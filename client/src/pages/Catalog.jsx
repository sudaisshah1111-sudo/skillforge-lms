import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpenCheck, Search, X } from 'lucide-react';
import api, { errorMessage } from '../services/api.js';
import CourseCard, { CourseCardSkeleton } from '../components/CourseCard.jsx';
import Pagination from '../components/Pagination.jsx';
import { Alert, EmptyState } from '../components/Feedback.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { plural } from '../utils/format.js';

const LEVELS = [
  ['', 'All levels'],
  ['beginner', 'Beginner'],
  ['intermediate', 'Intermediate'],
  ['advanced', 'Advanced'],
];
const SORTS = [
  ['newest', 'Newest first'],
  ['oldest', 'Oldest first'],
  ['title', 'Title A to Z'],
];
const PAGE_SIZE = 9;

export default function Catalog() {
  usePageTitle('Courses');
  
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const category = params.get('category') || '';
  const level = params.get('level') || '';
  const sort = params.get('sort') || 'newest';
  const page = Math.max(parseInt(params.get('page'), 10) || 1, 1);

  const [searchInput, setSearchInput] = useState(search);
  const [categories, setCategories] = useState([]);
  const [state, setState] = useState({ loading: true, courses: [], pagination: null, error: '' });

  const update = (changes) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(changes).forEach(([key, value]) => {
          const isDefault = (key === 'page' && value === 1) || (key === 'sort' && value === 'newest');
          if (value === '' || value === null || value === undefined || isDefault) next.delete(key);
          else next.set(key, value);
        });
        return next;
      },
      { replace: true }
    );

 
  useEffect(() => setSearchInput(search), [search]);

  
  useEffect(() => {
    if (searchInput === search) return undefined;
    const timer = setTimeout(() => update({ search: searchInput.trim(), page: 1 }), 400);
    return () => clearTimeout(timer);
   
  }, [searchInput]);

  useEffect(() => {
    api
      .get('/courses/categories')
      .then((res) => setCategories(res.data.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    api
      .get('/courses', { params: { search, category, level, sort, page, limit: PAGE_SIZE } })
      .then((res) => {
        if (!cancelled) setState({ loading: false, courses: res.data.courses, pagination: res.data.pagination, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setState({ loading: false, courses: [], pagination: null, error: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [search, category, level, sort, page]);

  const hasFilters = !!(search || category || level || sort !== 'newest');
  const clearAll = () => setParams({}, { replace: true });

  return (
    <div className="container section">
      <div className="page-head">
        <h1>Explore courses</h1>
        <p className="muted">Find your next skill. Every course ends with a verifiable certificate.</p>
      </div>

      <div className="filters">
        <div className="input-wrap filter-search">
          <Search size={18} className="field-icon" />
          <input
            className="input"
            placeholder="Search courses…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search courses"
          />
        </div>
        <select className="select" value={category} onChange={(e) => update({ category: e.target.value, page: 1 })} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select className="select" value={level} onChange={(e) => update({ level: e.target.value, page: 1 })} aria-label="Level">
          {LEVELS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select className="select" value={sort} onChange={(e) => update({ sort: e.target.value, page: 1 })} aria-label="Sort by">
          {SORTS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button className="btn btn-ghost btn-sm" onClick={clearAll}>
            <X size={16} /> Clear
          </button>
        )}
      </div>

      {state.error && <Alert type="error">{state.error}</Alert>}

      {!state.loading && state.pagination && (
        <p className="muted results-bar">{plural(state.pagination.total, 'course')} found</p>
      )}

      {state.loading ? (
        <div className="course-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <CourseCardSkeleton key={i} />
          ))}
        </div>
      ) : state.courses.length ? (
        <>
          <div className="course-grid">
            {state.courses.map((c) => (
              <CourseCard key={c._id} course={c} />
            ))}
          </div>
          <Pagination
            page={page}
            pages={state.pagination?.pages || 1}
            onChange={(p) => {
              update({ page: p });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      ) : (
        !state.error && (
          <EmptyState
            icon={BookOpenCheck}
            title="No courses match your search"
            text="Try a different word or remove some filters."
            action={
              hasFilters && (
                <button className="btn btn-outline btn-sm" onClick={clearAll}>
                  Clear filters
                </button>
              )
            }
          />
        )
      )}
    </div>
  );
}