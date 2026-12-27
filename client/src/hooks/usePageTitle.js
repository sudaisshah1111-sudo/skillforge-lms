import { useEffect } from 'react';


export default function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | SkillForge` : 'SkillForge | Learn. Build. Get certified.';
  }, [title]);
}