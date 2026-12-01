import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

function youtubeChannelProxy(): Plugin {
  return {
    name: 'yt-channel-dev-proxy',
    configureServer(server) {
      // YouTube response headers sering melebihi batas 16KB http-proxy Node; pakai fetch (undici) + header minimal.
      server.middlewares.use('/yt-channel', async (req, res, next) => {
        if (req.method !== 'GET' || !req.url) return next()
        if (!req.url.startsWith('/@') && !req.url.startsWith('/results?')) {
          res.statusCode = 400
          res.end('Unsupported path')
          return
        }
        try {
          const upstream = await fetch(`https://www.youtube.com${req.url}`, {
            headers: {
              'user-agent': 'Mozilla/5.0',
              'accept-language': 'id,en;q=0.9',
            },
          })
          res.statusCode = upstream.status
          res.setHeader(
            'content-type',
            upstream.headers.get('content-type') || 'text/html; charset=utf-8'
          )
          res.end(await upstream.text())
        } catch (err) {
          next(err)
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), youtubeChannelProxy()],
  base: './',
  server: {
    proxy: {
      '/yt-rss': {
        target: 'https://www.youtube.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/yt-rss/, '/feeds/videos.xml'),
      },
    },
  },
})
