import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { Avatar, FeedSkeleton, timeAgo, useToast, applyReaction } from '../ui'
import { ReactionBar } from '../components/PostCard'
import ReportDialog from '../components/ReportDialog'
import { IconFlag, IconTrash, IconChat } from '../Icons'

export default function PostDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const { error, success } = useToast()
  const navigate = useNavigate()

  const [post, setPost] = useState(null)
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [anon, setAnon] = useState(false)
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState(null)

  const load = useCallback(async () => {
    try {
      const data = await api.getPost(id)
      setPost(data.post)
      setComments(data.comments)
    } catch (err) { error(err.message) } finally { setLoading(false) }
  }, [id, error])

  useEffect(() => { load() }, [load])

  const onReact = async (_post, reaction) => {
    setPost((p) => applyReaction(p, reaction))
    try { await api.likePost(post.id, reaction) } catch { load() }
  }

  const onDelete = async () => {
    if (!confirm('Remove this post?')) return
    try { await api.deletePost(post.id); success('Post removed.'); navigate('/feed') }
    catch (err) { error(err.message) }
  }

  const addComment = async (e) => {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    try {
      const { comment } = await api.addComment(id, { content: text, isAnonymous: anon })
      setComments((c) => [...c, comment])
      setText(''); setAnon(false)
    } catch (err) { error(err.message) } finally { setBusy(false) }
  }

  if (loading) return <div className="page page-narrow"><FeedSkeleton count={1} /></div>
  if (!post) return <div className="page"><p className="muted">Post not found.</p></div>

  return (
    <div className="page page-narrow">
      <button className="back-link" onClick={() => navigate(-1)}>← Back</button>

      <article className="post-card post-card-detail">
        <header className="post-head">
          <Avatar name={post.author.fullName} color={post.author.avatarColor} anonymous={post.author.anonymous} size={46} photo={post.author.avatarUrl} />
          <div className="post-meta">
            <div className="post-author">
              {post.author.anonymous
                ? <span className="anon-name">Anonymous Brother</span>
                : post.author.fullName}
              {post.author.anonymous && <span className="badge badge-muted">anonymous</span>}
            </div>
            <div className="post-sub">
              {post.author.county && <span>{post.author.county}</span>}
              <span>·</span><span>{timeAgo(post.createdAt)}</span>
              {post.groupName && <><span>·</span><Link className="post-group" to={`/circles/${post.groupId}`}>{post.groupName}</Link></>}
            </div>
          </div>
          <span className="cat-pill">{post.category}</span>
        </header>

        <div className="post-body"><p>{post.content}</p></div>

        <footer className="post-foot">
          <ReactionBar post={post} onReact={onReact} />
          <span className="act"><IconChat width={19} height={19} /><span>{comments.length}</span></span>
          <div className="post-foot-right">
            {post.isMine && <button className="act act-quiet" onClick={onDelete} title="Delete"><IconTrash width={18} height={18} /></button>}
            <button className="act act-quiet" onClick={() => setReport({ type: 'post', id: post.id, label: 'this post' })} title="Report">
              <IconFlag width={18} height={18} />
            </button>
          </div>
        </footer>
      </article>

      <section className="comments">
        <h3>{comments.length} {comments.length === 1 ? 'reply' : 'replies'}</h3>
        {comments.map((c) => (
          <div className="comment" key={c.id}>
            <Avatar name={c.author.fullName} color={c.author.avatarColor} anonymous={c.author.anonymous} size={36} photo={c.author.avatarUrl} />
            <div className="comment-body">
              <div className="comment-head">
                <strong>{c.author.anonymous ? 'Anonymous Brother' : c.author.fullName}</strong>
                <span className="muted small">{timeAgo(c.createdAt)}</span>
              </div>
              <p>{c.content}</p>
              <button className="link-btn small" onClick={() => setReport({ type: 'comment', id: c.id, label: 'this reply' })}>Report</button>
            </div>
          </div>
        ))}

        <form className="comment-form" onSubmit={addComment}>
          <Avatar name={user?.fullName} color={user?.avatarColor} anonymous={anon} size={38} photo={user?.avatarUrl} />
          <div className="comment-input">
            <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)}
              placeholder="Write an encouraging or honest reply…" maxLength={2000} />
            <div className="comment-actions">
              <label className={`anon-toggle ${anon ? 'on' : ''}`}>
                <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />
                <span>Reply anonymously</span>
              </label>
              <button className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Reply'}</button>
            </div>
          </div>
        </form>
      </section>

      <ReportDialog open={!!report} onClose={() => setReport(null)}
        targetType={report?.type} targetId={report?.id} label={report?.label} />
    </div>
  )
}
