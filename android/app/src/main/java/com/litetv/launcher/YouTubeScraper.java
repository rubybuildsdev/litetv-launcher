package com.litetv.launcher;

import android.net.Uri;
import android.text.Html;
import android.util.Xml;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;

import org.json.JSONObject;
import org.xmlpull.v1.XmlPullParser;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Future;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

class YouTubeScraper {

    private static final int SEARCH_HTML_MAX_BYTES = 2 * 1024 * 1024;
    private static final int HANDLE_HTML_MAX_BYTES = 1536 * 1024;
    private static final int RSS_TITLE_MAX_BYTES = 64 * 1024;

    private static final Pattern YT_CHANNEL_ID_PATTERN = Pattern.compile("(UC[A-Za-z0-9_-]{22})");
    private static final Pattern YT_HANDLE_URL_PATTERN = Pattern.compile("youtube\\.com/@([A-Za-z0-9._-]+)");
    private static final Pattern YT_HTML_ID_PATTERN =
            Pattern.compile("(?:channel_id=|\"externalId\"\\s*:\\s*\"|\"browseId\"\\s*:\\s*\")(UC[A-Za-z0-9_-]{22})");
    private static final Pattern YT_SEARCH_CHANNEL_PATTERN =
            Pattern.compile("\"channelRenderer\":\\{\"channelId\":\"(UC[A-Za-z0-9_-]{22})\",\"title\":\\{\"simpleText\":\"((?:\\\\.|[^\"\\\\])*)\"");
    private static final Pattern HTML_TITLE_PATTERN = Pattern.compile("<title>([^<]+)</title>", Pattern.CASE_INSENSITIVE);

    JSArray searchChannels(String input) {
        JSArray out = new JSArray();
        Matcher idMatcher = YT_CHANNEL_ID_PATTERN.matcher(input);
        if (idMatcher.find() && (input.startsWith("UC") || input.contains("/channel/"))) {
            String channelId = idMatcher.group(1);
            String title = fetchRssChannelTitle(channelId);
            JSObject obj = new JSObject();
            obj.put("id", channelId);
            obj.put("name", title != null && !title.isEmpty() ? title : channelId);
            out.put(obj);
            return out;
        }

        Matcher urlHandle = YT_HANDLE_URL_PATTERN.matcher(input);
        String explicitHandle = null;
        if (urlHandle.find()) {
            explicitHandle = urlHandle.group(1);
        } else if (input.startsWith("@") && input.substring(1).matches("[A-Za-z0-9._-]+")) {
            explicitHandle = input.substring(1);
        }
        if (explicitHandle != null && !explicitHandle.isEmpty()) {
            JSObject single = resolveHandleSync(explicitHandle);
            if (single != null) {
                out.put(single);
                return out;
            }
        }

        String searchHtml = fetchTextBounded(
                "https://www.youtube.com/results?search_query=" + Uri.encode(input) + "&sp=EgIQAg%3D%3D",
                "Mozilla/5.0",
                SEARCH_HTML_MAX_BYTES
        );
        if (searchHtml != null && !searchHtml.isEmpty()) {
            Set<String> seen = new HashSet<>();
            Matcher m = YT_SEARCH_CHANNEL_PATTERN.matcher(searchHtml);
            while (m.find() && out.length() < 5) {
                String cid = m.group(1);
                String rawName = m.group(2);
                if (cid == null || seen.contains(cid)) continue;
                seen.add(cid);
                String name = unescapeJsonString(rawName);
                if (name.isEmpty()) name = cid;
                JSObject obj = new JSObject();
                obj.put("id", cid);
                obj.put("name", name);
                out.put(obj);
            }
        }
        return out;
    }

    JSArray fetchFeed(List<String> channelIds, int maxPerChannel, ExecutorService feedExecutor) {
        List<JSObject> collected = fetchChannelsInParallel(channelIds, maxPerChannel, feedExecutor);

        Collections.sort(collected, (a, b) -> {
            String pa = a.getString("published", "");
            String pb = b.getString("published", "");
            return pb.compareTo(pa);
        });

        JSArray items = new JSArray();
        int limit = Math.min(collected.size(), 16);
        for (int i = 0; i < limit; i++) {
            items.put(collected.get(i));
        }
        return items;
    }

    private JSObject resolveHandleSync(String handle) {
        String html = fetchTextBounded(
                "https://www.youtube.com/@" + Uri.encode(handle),
                "Mozilla/5.0",
                HANDLE_HTML_MAX_BYTES
        );
        if (html == null || html.isEmpty()) return null;

        Matcher htmlId = YT_HTML_ID_PATTERN.matcher(html);
        if (!htmlId.find()) return null;
        String channelId = htmlId.group(1);

        String name = "@" + handle;
        Matcher titleMatcher = HTML_TITLE_PATTERN.matcher(html);
        if (titleMatcher.find()) {
            String decoded = Html.fromHtml(titleMatcher.group(1), Html.FROM_HTML_MODE_LEGACY).toString().trim();
            if (decoded.endsWith(" - YouTube")) {
                decoded = decoded.substring(0, decoded.length() - " - YouTube".length()).trim();
            }
            if (!decoded.isEmpty() && !"YouTube".equalsIgnoreCase(decoded)) {
                name = decoded;
            }
        }

        JSObject obj = new JSObject();
        obj.put("id", channelId);
        obj.put("name", name);
        return obj;
    }

    String unescapeJsonString(String raw) {
        if (raw == null || raw.isEmpty()) return "";
        try {
            return new JSONObject("{\"t\":\"" + raw + "\"}").optString("t", raw).trim();
        } catch (Exception ignored) {
            return raw.replace("\\\"", "\"").replace("\\\\", "\\").trim();
        }
    }

    private String fetchRssChannelTitle(String channelId) {
        String xml = fetchTextBounded(
                "https://www.youtube.com/feeds/videos.xml?channel_id=" + Uri.encode(channelId),
                "TVKeluarga/1.0 (Android TV)",
                RSS_TITLE_MAX_BYTES
        );
        if (xml == null || xml.isEmpty()) return null;
        Matcher m = HTML_TITLE_PATTERN.matcher(xml);
        if (!m.find()) return null;
        String decoded = Html.fromHtml(m.group(1), Html.FROM_HTML_MODE_LEGACY).toString().trim();
        return decoded.isEmpty() ? null : decoded;
    }

    private String fetchTextBounded(String targetUrl, String userAgent, int maxBytes) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(targetUrl);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(6000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", userAgent);
            if (conn.getResponseCode() != HttpURLConnection.HTTP_OK) {
                return null;
            }
            try (InputStream is = conn.getInputStream();
                 ByteArrayOutputStream out = new ByteArrayOutputStream(Math.min(maxBytes, 16384))) {
                byte[] buf = new byte[8192];
                int total = 0;
                int n;
                while (total < maxBytes && (n = is.read(buf, 0, Math.min(buf.length, maxBytes - total))) != -1) {
                    out.write(buf, 0, n);
                    total += n;
                }
                return new String(out.toByteArray(), StandardCharsets.UTF_8);
            }
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    // Setiap channel diambil lewat koneksi HTTP tersendiri (connect 4.5s + read 5.5s),
    // jadi kalau dijalankan berurutan, N channel bisa menahan thread sampai N*10 detik.
    // Di sini seluruh channel diambil PARALEL lewat executor terpisah (bukan bgExecutor,
    // supaya tidak berebut slot dengan scan aplikasi), dengan batas waktu total agar
    // pemanggilan plugin ini tetap selesai dalam waktu yang wajar meski satu channel lambat.
    private List<JSObject> fetchChannelsInParallel(
            List<String> channelIds,
            int maxPerChannel,
            ExecutorService feedExecutor
    ) {
        List<JSObject> collected = new ArrayList<>();
        if (channelIds.isEmpty() || feedExecutor.isShutdown()) return collected;

        try {
            List<Callable<List<JSObject>>> tasks = new ArrayList<>();
            for (String channelId : channelIds) {
                tasks.add(() -> fetchSingleChannelRss(channelId, maxPerChannel));
            }

            List<Future<List<JSObject>>> futures = feedExecutor.invokeAll(tasks, 9, TimeUnit.SECONDS);
            for (Future<List<JSObject>> future : futures) {
                try {
                    if (future.isDone() && !future.isCancelled()) {
                        collected.addAll(future.get());
                    }
                } catch (Exception ignored) {
                    // Channel ini gagal/timeout; lanjutkan dengan hasil channel lain
                }
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (RejectedExecutionException ignored) {
            // Plugin sedang ditutup
        }
        return collected;
    }

    private List<JSObject> fetchSingleChannelRss(String channelId, int maxItems) {
        List<JSObject> results = new ArrayList<>();
        if (channelId == null || !channelId.startsWith("UC")) {
            return results;
        }
        HttpURLConnection conn = null;
        try {
            URL url = new URL("https://www.youtube.com/feeds/videos.xml?channel_id=" + Uri.encode(channelId));
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(4500);
            conn.setReadTimeout(5500);
            conn.setRequestProperty("User-Agent", "TVKeluarga/1.0 (Android TV)");

            if (conn.getResponseCode() != HttpURLConnection.HTTP_OK) {
                return results;
            }

            try (InputStream is = conn.getInputStream()) {
                return parseRssEntries(is, channelId, maxItems);
            }
        } catch (Exception ignored) {
            // Abaikan error jaringan/timeout agar tidak memblokir channel lain
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
        return results;
    }

    List<JSObject> parseRssEntries(InputStream is, String channelId, int maxItems) throws Exception {
        List<JSObject> results = new ArrayList<>();
        XmlPullParser parser = Xml.newPullParser();
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false);
        parser.setInput(is, "UTF-8");

        boolean inEntry = false;
        boolean inAuthor = false;
        String currentTag = "";
        String videoId = "";
        String title = "";
        String published = "";
        String channelName = "";

        int eventType = parser.getEventType();
        while (eventType != XmlPullParser.END_DOCUMENT && results.size() < maxItems) {
            if (eventType == XmlPullParser.START_TAG) {
                currentTag = parser.getName();
                if ("entry".equals(currentTag)) {
                    inEntry = true;
                    inAuthor = false;
                    videoId = "";
                    title = "";
                    published = "";
                    channelName = "";
                } else if (inEntry && "author".equals(currentTag)) {
                    inAuthor = true;
                }
            } else if (eventType == XmlPullParser.TEXT && inEntry) {
                String text = parser.getText();
                if (text != null) {
                    if ("yt:videoId".equals(currentTag) || "videoId".equals(currentTag)) {
                        videoId += text;
                    } else if ("title".equals(currentTag) && !inAuthor) {
                        title += text;
                    } else if ("published".equals(currentTag)) {
                        published += text;
                    } else if ("name".equals(currentTag) && inAuthor) {
                        channelName += text;
                    }
                }
            } else if (eventType == XmlPullParser.END_TAG) {
                String endTag = parser.getName();
                if ("author".equals(endTag)) {
                    inAuthor = false;
                } else if ("entry".equals(endTag) && inEntry) {
                    String vid = videoId.trim();
                    String ttl = title.trim();
                    String pub = published.trim();
                    String ch = channelName.trim().isEmpty() ? "YouTube" : channelName.trim();
                    if (!vid.isEmpty() && !ttl.isEmpty()) {
                        JSObject obj = new JSObject();
                        obj.put("id", channelId + ":" + vid);
                        obj.put("videoId", vid);
                        obj.put("title", ttl);
                        obj.put("channelName", ch);
                        obj.put("channelId", channelId);
                        obj.put("thumbnail", "https://i.ytimg.com/vi/" + vid + "/mqdefault.jpg");
                        obj.put("published", pub);
                        obj.put("url", "https://www.youtube.com/watch?v=" + vid);
                        results.add(obj);
                    }
                    inEntry = false;
                }
                currentTag = "";
            }
            eventType = parser.next();
        }
        return results;
    }
}
