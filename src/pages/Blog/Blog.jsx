import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock, Sprout } from 'lucide-react';
import PillBadge from '../../components/Shared/PillBadge';
import DoodleUnderline from '../../components/Shared/DoodleUnderline';
import FloatingLeaves from '../../components/Shared/FloatingLeaves';
import { useSection, safeHref } from '../../content/SiteContentContext';
import { formatDate, readingMinutes, publishedPosts } from './blogUtils';
import './Blog.css';

function PostCard({ post, featured = false }) {
  const cover = safeHref(post.cover?.src, '');
  return (
    <Link to={`/blog/${post.slug}`} className={`blg-card ${featured ? 'is-featured' : ''}`}>
      <div className="blg-card-cover">
        {cover ? (
          <img src={cover} alt={post.cover?.alt || ''} loading={featured ? 'eager' : 'lazy'} />
        ) : (
          <div className="blg-cover-fallback" aria-hidden="true">
            <Sprout size={featured ? 54 : 38} />
          </div>
        )}
        {featured && <span className="blg-featured-tag">Latest story</span>}
      </div>
      <div className="blg-card-body">
        <div className="blg-meta">
          {post.date && (
            <span>
              <CalendarDays size={14} /> {formatDate(post.date)}
            </span>
          )}
          <span>
            <Clock size={14} /> {readingMinutes(post)} min read
          </span>
        </div>
        <h3 className="blg-card-title">{post.title}</h3>
        {post.excerpt && <p className="blg-card-excerpt">{post.excerpt}</p>}
        <span className="blg-read-more">
          Read story <ArrowRight size={16} />
        </span>
      </div>
    </Link>
  );
}

export default function Blog() {
  const blog = useSection('blog');
  const posts = publishedPosts(blog.posts);
  const [featured, ...rest] = posts;

  return (
    <div className="page-blog">
      <FloatingLeaves />

      <section className="blg-hero">
        <div className="container blg-hero-inner">
          <PillBadge text={blog.pill} />
          <h1 className="blg-hero-title">
            <span className="blg-highlight">
              {blog.title}
              <DoodleUnderline className="blg-underline" />
            </span>
          </h1>
          {blog.intro && <p className="blg-hero-intro">{blog.intro}</p>}
        </div>
      </section>

      <section className="blg-list-section">
        <div className="container">
          {posts.length === 0 ? (
            <div className="blg-empty">
              <Sprout size={40} />
              <h2>Stories are on their way</h2>
              <p>We are busy with little adventures. Please check back soon for news and updates from our campus.</p>
              <Link to="/" className="blg-btn">
                Back to home <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <>
              <PostCard post={featured} featured />
              {rest.length > 0 && (
                <div className="blg-grid">
                  {rest.map((post) => (
                    <PostCard key={post.id || post.slug} post={post} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
