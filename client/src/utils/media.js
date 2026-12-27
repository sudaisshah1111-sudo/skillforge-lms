const VIDEO_ID = /^[\w-]{6,20}$/;


export function toEmbedUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.replace(/^www\./, '');
    let id = '';

    if (host === 'youtu.be') {
      id = url.pathname.slice(1).split('/')[0];
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else {
        const m = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/);
        id = m ? m[1] : '';
      }
    }
    if (id && VIDEO_ID.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;

    if (host === 'drive.google.com') {
      const m = url.pathname.match(/\/file\/d\/([^/]+)/);
      const driveId = m ? m[1] : url.searchParams.get('id');
      if (driveId && /^[\w-]+$/.test(driveId)) return `https://drive.google.com/file/d/${driveId}/preview`;
    }
  } catch (e) {
    
  }
  return null;
}


export function fileNameFromUrl(rawUrl) {
  try {
    const last = new URL(rawUrl).pathname.split('/').filter(Boolean).pop();
    return last ? decodeURIComponent(last) : 'Download file';
  } catch (e) {
    return 'Download file';
  }
}