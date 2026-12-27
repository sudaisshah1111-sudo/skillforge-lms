import { Link } from 'react-router-dom';
import { Flame } from 'lucide-react';

export default function Logo({ to = '/' }) {
  return (
    <Link to={to} className="logo" aria-label="SkillForge home">
      <span className="logo-mark">
        <Flame size={20} strokeWidth={2.4} />
      </span>
      <span>
        Skill<b>Forge</b>
      </span>
    </Link>
  );
}