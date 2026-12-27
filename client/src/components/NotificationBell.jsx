import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../services/api.js';
import { Spinner } from './Feedback.jsx';
import { timeAgo } from '../utils/format.js';

const POLL_MS = 30000;


const targetOf = (n) => {
  const m = String(n.link || '').match(/^\/courses\/([a-f0-9]{24})$/i);
  if (n.type === 'assignment_graded' && m) return `/learn/${m[1]}/assignments`;
  return n.link || '/';
};

export default function NotificationBell() {
  const navigate = useNavigate();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);

  const fetchCount = useCallback(() => {
    api
      .get('/notifications/unread-count')
      .then((res) => setCount(res.data.unreadCount))
      .catch(() => {});
  }, []);

 
  useEffect(() => {
    fetchCount();
    const timer = setInterval(fetchCount, POLL_MS);
    window.addEventListener('focus', fetchCount);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', fetchCount);
    };
  }, [fetchCount]);

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next) return;
    setLoading(true);
    try {
      const res = await api.get('/notifications', { params: { limit: 8 } });
      setItems(res.data.notifications);
      setCount(res.data.unreadCount);
    } catch (e) {
     
    } finally {
      setLoading(false);
    }
  };

  const openItem = (n) => {
    setOpen(false);
    if (!n.read) {
      api
        .patch(`/notifications/${n._id}/read`)
        .then((res) => setCount(res.data.unreadCount))
        .catch(() => {});
    }
    navigate(targetOf(n));
  };

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      setItems((list) => list.map((n) => ({ ...n, read: true })));
      setCount(0);
    } catch (e) {
      
    }
  };

  return (
    <div className="bell" ref={ref}>
      <button className="icon-btn" onClick={toggle} aria-label={`Notifications${count ? `, ${count} unread` : ''}`} aria-expanded={open}>
        <Bell size={18} />
      </button>
      {count > 0 && <span className="bell-badge">{count > 9 ? '9+' : count}</span>}

      {open && (
        <div className="notif-panel">
          <div className="notif-head">
            <strong>Notifications</strong>
            <button className="btn btn-ghost btn-sm" onClick={markAll} disabled={count === 0}>
              <CheckCheck size={16} /> Mark all read
            </button>
          </div>
          <div className="notif-list">
            {loading ? (
              <div className="center" style={{ padding: '1.5rem' }}>
                <Spinner />
              </div>
            ) : items.length ? (
              items.map((n) => (
                <button key={n._id} className={`notif-item${n.read ? '' : ' unread'}`} onClick={() => openItem(n)}>
                  <strong>{n.title}</strong>
                  <span>{n.message}</span>
                  <small>{timeAgo(n.createdAt)}</small>
                </button>
              ))
            ) : (
              <p className="muted center" style={{ padding: '1.5rem', margin: 0 }}>
                You have no notifications yet.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}