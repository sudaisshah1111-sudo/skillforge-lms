import { useEffect, useState } from 'react';
import { initialOf } from '../utils/format.js';


export default function Avatar({ name, src, size = 36 }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (src && !failed) {
    return <img className="avatar" style={style} src={src} alt={name || 'Profile'} onError={() => setFailed(true)} />;
  }
  return (
    <span className="avatar avatar-fallback" style={style} aria-hidden="true">
      {initialOf(name)}
    </span>
  );
}