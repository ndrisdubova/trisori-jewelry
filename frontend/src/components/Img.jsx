import { useState } from 'react';

export default function Img({ className = '', onLoad, ...props }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <img
      {...props}
      className={`img-fade ${loaded ? 'is-loaded' : ''} ${className}`}
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
    />
  );
}
