package com.litetv.launcher;

import static org.junit.Assert.assertEquals;

import org.junit.Before;
import org.junit.Test;

public class YouTubeScraperTest {

    private YouTubeScraper scraper;

    @Before
    public void setUp() {
        scraper = new YouTubeScraper();
    }

    @Test
    public void unescapeJsonString_returnsEmptyForNullOrEmpty() {
        assertEquals("", scraper.unescapeJsonString(null));
        assertEquals("", scraper.unescapeJsonString(""));
    }

    @Test
    public void unescapeJsonString_trimsPlainText() {
        assertEquals("KompasTV", scraper.unescapeJsonString("  KompasTV  "));
    }

    @Test
    public void unescapeJsonString_unescapesQuotesAndBackslashes() {
        assertEquals("Metro \"TV\" News", scraper.unescapeJsonString("Metro \\\"TV\\\" News"));
        assertEquals("Studio\\Live", scraper.unescapeJsonString("Studio\\\\Live"));
        assertEquals(
                "\"Channel\" \\ Official",
                scraper.unescapeJsonString("  \\\"Channel\\\" \\\\ Official  ")
        );
    }
}
