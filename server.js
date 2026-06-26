const express = require('express');
const ytdl = require('@distube/ytdl-core');
const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/index.html');
});

app.post('/info', async (req, res) => {
  try {
    const { url } = req.body;
    if (!ytdl.validateURL(url)) return res.json({ error: 'Invalid URL!' });
    const info = await ytdl.getInfo(url);
    const formats = info.formats
      .filter(f => f.hasVideo && f.hasAudio)
      .map(f => ({
        quality: f.qualityLabel,
        itag: f.itag,
        container: f.container,
        size: f.contentLength ? (f.contentLength / 1024 / 1024).toFixed(1) + ' MB' : 'Unknown'
      }))
      .filter(f => f.quality)
      .slice(0, 6);
    res.json({
      success: true,
      title: info.videoDetails.title,
      thumbnail: info.videoDetails.thumbnails.slice(-1)[0].url,
      channel: info.videoDetails.author.name,
      duration: Math.floor(info.videoDetails.lengthSeconds / 60) + ':' + (info.videoDetails.lengthSeconds % 60).toString().padStart(2,'0'),
      formats
    });
  } catch(e) {
    res.json({ error: 'Video nahi mili!' });
  }
});

app.get('/download', async (req, res) => {
  try {
    const { url, itag, title } = req.query;
    const safeTitle = (title || 'video').replace(/[^\w\s]/gi, '').substring(0,50);
    res.header('Content-Disposition', `attachment; filename="${safeTitle}.mp4"`);
    res.header('Content-Type', 'video/mp4');
    ytdl(url, { quality: itag }).pipe(res);
  } catch(e) {
    res.status(500).send('Download failed!');
  }
});

app.get('/audio', async (req, res) => {
  try {
    const { url, title } = req.query;
    const safeTitle = (title || 'audio').replace(/[^\w\s]/gi, '').substring(0,50);
    res.header('Content-Disposition', `attachment; filename="${safeTitle}.mp3"`);
    res.header('Content-Type', 'audio/mpeg');
    ytdl(url, { filter: 'audioonly', quality: 'highestaudio' }).pipe(res);
  } catch(e) {
    res.status(500).send('Download failed!');
  }
});

app.listen(8080, () => console.log('✅ Server running on port 8080'));
