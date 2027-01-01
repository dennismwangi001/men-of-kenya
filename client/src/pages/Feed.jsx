import { useCallback, useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { useToast, FeedSkeleton, EmptyState, Chip, applyReaction } from '../ui'
import Composer from '../components/Composer'
import PostCard from '../components/PostCard'
import ReportDialog from '../components/ReportDialog'
import { CATEGORIES } from '../constants'
import { IconCircles, IconChatHeart, IconFire } from '../Icons'

const SCOPES = [
  { value: 'all', label: 'Everyone' },
  { value: 'county', label: 'My county' },
  { value: 'following', label: 'My circles' }
]

export default function Feed() {
  const { user } = useAuth()
  const { error, success } = useToast()
  const [params, setParams] = useSearchParams()

  const q = params.get('q') || ''
  const authorId = params.get('authorId') || ''
  const [scope, setScope] = useState('all')
  const [category, setCategory] = useState('All')

  const [posts, setPosts] = useState([])
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [report, setReport] = useState(null)
  const [prompt, setPrompt] = useState('')
  const [isWednesday, setIsWednesday] = useState(false)
  const [seed, setSeed] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { posts } = await api.listPosts({ scope, category, q, authorId })
      setPosts(posts)
    } catch (err) {
      error(err.message)
    } finally {
      setLoading(false)
    }
  }, [scope, category, q, authorId, error])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    api.listGroups().then(({ groups }) => {
      const mine = groups.filter((g) => g.isMember)
      setGroups(mine)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    api.dailyPrompt().then(({ prompt, is_wednesday }) => {
      setPrompt(prompt)
      setIsWednesday(!!is_wednesday)
    }).catch(() => {})
  }, [])

  const answerPrompt = () => setSeed({ text: `Today\u2019s question: ${prompt}\n\n`, nonce: Date.now() })

  const onReact = async (post, reaction) => {
    setPosts((list) => list.map((p) => (p.id === post.id ? applyReaction(p, reaction) : p)))
    try { await api.likePost(post.id, reaction) } catch { load() }
  }

  const onDelete = async (post) => {
    if (!confirm('Remove this post? This cannot be undone.')) return
    try {
      await api.deletePost(post.id)
      setPosts((list) => list.filter((p) => p.id !== post.id))
      success('Post removed.')
    } catch (err) { error(err.message) }
  }

  const clearFilter = () => {
    setParams({})
    setCategory('All')
    setScope('all')
  }

  const hasFilter = q || authorId || category !== 'All' || scope !== 'all'

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Home</h1>
          <p className="muted small">Hi {user?.fullName?.split(' ')[0]} — men from {user?.county || 'Kenya'} and beyond are here.</p>
        </div>
        <Link to="/circles" className="btn btn-outline btn-sm"><IconCircles width={17} height={17} /> My circles</Link>
      </div>

      {prompt && (
        <div className={`prompt-card ${isWednesday ? 'prompt-card--wednesday' : ''}`}>
          <div className="prompt-head">
            {isWednesday ? <IconFire width={18} height={18} /> : <IconChatHeart width={18} height={18} />}
            <span>{isWednesday ? 'Wednesday Wisdom' : 'Today&rsquo;s question'}</span>
          </div>
          <p className="prompt-text">{prompt}</p>
          <button className="btn btn-outline btn-sm" onClick={answerPrompt}>Share your answer</button>
        </div>
      )}

      <Composer groups={groups} seed={seed} onCreated={(post) => setPosts((p) => [post, ...p])} />

      <div className="filters">
        <div className="filter-row">
          {SCOPES.map((s) => (
            <Chip key={s.value} active={scope === s.value} onClick={() => setScope(s.value)}>{s.label}</Chip>
          ))}
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="filter-select" aria-label="Category">
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {hasFilter && (
        <div className="active-filter">
          <span className="muted small">Filtering feed</span>
          {q && <span className="badge">{`“${q}”`}</span>}
          {authorId && <span className="badge">one member</span>}
          <button className="link-btn" onClick={clearFilter}>clear</button>
        </div>
      )}

      {loading ? (
        <FeedSkeleton />
      ) : posts.length === 0 ? (
        <EmptyState
          icon={<IconCircles width={26} height={26} />}
          title={hasFilter ? 'Nothing matches those filters' : 'Be the first to speak'}
          action={hasFilter
            ? <button className="btn btn-outline btn-sm" onClick={clearFilter}>Clear filters</button>
            : null}
        >
          {hasFilter
            ? 'Try widening your search — the brotherhood is bigger than it looks.'
            : 'Share a win, a question or an honest thought. Someone out there needs to read exactly what you are holding in today.'}
        </EmptyState>
      ) : (
        <div className="feed">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onReact={onReact}
              onDelete={onDelete}
              onReport={(p, type) => setReport({ type, id: p.id, label: p.isAnonymous ? 'an anonymous post' : `${p.author.fullName}'s post` })}
            />
          ))}
        </div>
      )}

      <ReportDialog
        open={!!report}
        onClose={() => setReport(null)}
        targetType={report?.type}
        targetId={report?.id}
        label={report?.label}
      />
    </div>
  )
}
