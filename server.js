const express = require('express');
const { exec, spawn } = require('child_process');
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
    exec(`yt-dlp -J "${url}"`, { maxBuffer: 10*1024*1024 }, (err, stdout) => {
      if (err) return res.json({ error: 'Video nahi mili!' });
      const info = JSON.parse(stdout);
      
      const qualities = [
        { label: '1080p', height: 1080 },
        { label: '720p', height: 720 },
        { label: '480p', height: 480 },
        { label: '360p', height: 360 },
      ];

      const formats = qualities
        .filter(q => info.formats && info.formats.some(f => f.height === q.height && f.vcodec && f.vcodec.includes('avc')))
        .map(q => ({ quality: q.label, format_id: `bestvideo[height=${q.height}][vcodec^=avc]+bestaudio/best[height<=${q.height}]`, size: '~' }));

      if (formats.length === 0) {
        formats.push({ quality: '360p', format_id: 'best[height<=360]', size: '~' });
        formats.push({ quality: '480p', format_id: 'best[height<=480]', size: '~' });
        formats.push({ quality: '720p', format_id: 'best[height<=720]', size: '~' });
      }

      res.json({
        success: true,
        title: info.title,
        thumbnail: info.thumbnail,
        channel: info.uploader || '',
        duration: Math.floor((info.duration||0)/60)+':'+(((info.duration||0)%60)).toString().padStart(2,'0'),
        formats
      });
    });
  } catch(e) {
    res.json({ error: 'Error: ' + e.message });
  }
});

app.get('/download', (req, res) => {
  const { url, format_id, title } = req.query;
  const safeTitle = (title||'video').replace(/[^\w\s]/gi,'').substring(0,40);
  res.header('Content-Disposition', `attachment; filename="${safeTitle}.mp4"`);
  res.header('Content-Type', 'video/mp4');
  const proc = spawn('yt-dlp', [
    '-f', format_id || 'best[height<=720]',
    '--merge-output-format', 'mp4',
    '-o', '-',
    url
  ]);
  proc.stdout.pipe(res);
  proc.stderr.on('data', d => console.log(d.toString()));
  proc.on('error', e => console.log(e));
});

app.get('/audio', (req, res) => {
  const { url, title } = req.query;
  const safeTitle = (title||'audio').replace(/[^\w\s]/gi,'').substring(0,40);
  res.header('Content-Disposition', `attachment; filename="${safeTitle}.mp3"`);
  res.header('Content-Type', 'audio/mpeg');
  const proc = spawn('yt-dlp', [
    '-f', 'bestaudio',
    '--extract-audio',
    '--audio-format', 'mp3',
    '-o', '-',
    url
  ]);
  proc.stdout.pipe(res);
  proc.stderr.on('data', d => console.log(d.toString()));
});

app.listen(process.env.PORT||8080, ()=>console.log('✅ Server running!'));
