import { Link } from 'react-router-dom'
import { Avatar, timeAgo } from '../ui'
import { REACTIONS } from '../constants'
import { IconChat, IconFlag, IconTrash } from '../Icons'

export function ReactionBar({ post, onReact }) {
  return (
    <div className="reactions">
      {REACTIONS.map((r) => {
        const count = (post.reactions && post.reactions[r.key]) || 0
        const on = post.myReaction === r.key
        return (
          <button
            key={r.key}
            type="button"
            className={`react ${on ? 'react-on' : ''}`}
            onClick={() => onReact(post, r.key)}
            title={r.label}
            aria-label={r.label}
            aria-pressed={on}
          >
            <span className="react-emoji">{r.emoji}</span>
            {count > 0 && <span className="react-count">{count}</span>}
          </button>
        )
      })}
    </div>
  )
}

export default function PostCard({ post, onReact, onReport, onDelete, showGroupLink = true }) {
  return (
    <article className="post-card">
      <header className="post-head">
        <Avatar name={post.author.fullName} color={post.author.avatarColor} anonymous={post.author.anonymous} size={42} photo={post.author.avatarUrl} />
        <div className="post-meta">
          <div className="post-author">
            {post.author.anonymous
              ? <span className="anon-name">Anonymous Brother</span>
              : post.author.id
                ? <Link to={`/feed?authorId=${post.author.id}`}>{post.author.fullName}</Link>
                : <span>{post.author.fullName}</span>}
            {post.author.anonymous && <span className="badge badge-muted">anonymous</span>}
            {!post.author.anonymous && post.author.isDemo && <span className="badge badge-demo">demo</span>}
          </div>
          <div className="post-sub">
            {post.author.county && <span>{post.author.county}</span>}
            <span>·</span>
            <span>{timeAgo(post.createdAt)}</span>
            {post.groupName && showGroupLink && (
              <>
                <span>·</span>
                <Link className="post-group" to={`/circles/${post.groupId}`}>{post.groupName}</Link>
              </>
            )}
          </div>
        </div>
        <span className="cat-pill">{post.category}</span>
      </header>

      <Link to={`/post/${post.id}`} className="post-body">
        <p>{post.content}</p>
        {post.imageUrl && <img src={post.imageUrl} alt="Post attachment" className="post-image" />}
      </Link>

      <footer className="post-foot">
        <ReactionBar post={post} onReact={onReact} />
        <Link className="act" to={`/post/${post.id}`} aria-label="Comments">
          <IconChat width={19} height={19} /><span>{post.commentCount}</span>
        </Link>
        <div className="post-foot-right">
          {post.isMine && (
            <button className="act act-quiet" onClick={() => onDelete(post)} title="Delete post">
              <IconTrash width={18} height={18} />
            </button>
          )}
          <button className="act act-quiet" onClick={() => onReport(post, 'post')} title="Report post">
            <IconFlag width={18} height={18} />
          </button>
        </div>
      </footer>
    </article>
  )
}
