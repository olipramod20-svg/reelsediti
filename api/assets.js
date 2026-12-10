module.exports = async function searchStockAssets(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const query = String(req.body && req.body.query || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const kind = req.body && req.body.kind === 'photo' ? 'photo' : 'video';
  if (!query) return res.status(400).json({ error: 'Enter a scene description to search.' });

  const jobs = [];
  if (process.env.PEXELS_API_KEY) {
    jobs.push((async () => {
      const path = kind === 'video' ? 'v1/videos/search' : 'v1/search';
      const base = kind === 'video' ? 'https://api.pexels.com/' : 'https://api.pexels.com/';
      const url = new URL(path, base);
      url.searchParams.set('query', query);
      url.searchParams.set('per_page', '4');
      url.searchParams.set('orientation', 'portrait');
      const response = await fetch(url, { headers: { Authorization: process.env.PEXELS_API_KEY } });
      if (!response.ok) throw new Error('Pexels search failed');
      const data = await response.json();
      const list = kind === 'video' ? data.videos || [] : data.photos || [];
      return list.map(item => {
        if (kind === 'video') {
          const files = (item.video_files || []).slice().sort((a,b) => (b.height||0)-(a.height||0));
          const best = files.find(f => (f.height||0) >= 720) || files[0] || {};
          return { provider:'Pexels',kind,title:'Video by '+(item.user&&item.user.name||'Pexels creator'),url:item.url,thumbnail:item.image,width:best.width||item.width,height:best.height||item.height,duration:item.duration,license:'Pexels License' };
        }
        const src = item.src || {};
        return { provider:'Pexels',kind,title:'Photo by '+(item.photographer||'Pexels creator'),url:item.url,thumbnail:src.medium||src.small,width:item.width,height:item.height,license:'Pexels License' };
      });
    })());
  }
  if (process.env.PIXABAY_API_KEY) {
    jobs.push((async () => {
      const url = new URL(kind === 'video' ? 'https://pixabay.com/api/videos/' : 'https://pixabay.com/api/');
      url.searchParams.set('key', process.env.PIXABAY_API_KEY);
      url.searchParams.set('q', query);
      url.searchParams.set('per_page', '4');
      url.searchParams.set('safesearch', 'true');
      if (kind === 'photo') url.searchParams.set('image_type', 'photo');
      const response = await fetch(url);
      if (!response.ok) throw new Error('Pixabay search failed');
      const data = await response.json();
      return (data.hits || []).map(item => {
        if (kind === 'video') {
          const formats = item.videos || {};
          const best = formats.large || formats.medium || formats.small || {};
          return { provider:'Pixabay',kind,title:'Video by '+(item.user||'Pixabay creator'),url:item.pageURL,thumbnail:best.thumbnail||'',width:best.width||0,height:best.height||0,duration:item.duration,license:'Pixabay Content License' };
        }
        return { provider:'Pixabay',kind,title:'Photo by '+(item.user||'Pixabay creator'),url:item.pageURL,thumbnail:item.webformatURL||item.previewURL,width:item.imageWidth,height:item.imageHeight,license:'Pixabay Content License' };
      });
    })());
  }

  if (!jobs.length) return res.status(503).json({ error:'Stock API keys are not configured.', configured:false, assets:[] });
  const settled = await Promise.allSettled(jobs);
  const assets = settled.flatMap(result => result.status === 'fulfilled' ? result.value : []);
  const providersUnavailable = settled.some(result => result.status === 'rejected');
  return res.status(200).json({ assets, configured:true, partial:providersUnavailable });
};

