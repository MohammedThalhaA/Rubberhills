import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarDays, Clock, User, Sprout } from 'lucide-react';
import FloatingLeaves from '../../components/Shared/FloatingLeaves';
import { useSection, safeHref } from '../../content/SiteContentContext';
import { formatDate, readingMinutes, publishedPosts } from './blogUtils';
import './Blog.css';

/** Renders one content block. Text is shown as plain text (never as HTML). */
function Block({ block }) {
  switch (block.type) {
    case 'heading':
      return block.text ? <h2 className="blg-art-h2">{block.text}</h2> : null;
    case 'quote':
      return block.text ? (
        <blockquote className="blg-art-quote">
          <p>{block.text}</p>
          {block.caption && <cite>— {block.caption}</cite>}
        </blockquote>
      ) : null;
    case 'list': {
      const items = (block.items || []).filter((x) => String(x).trim());
      return items.length ? (
        <ul className="blg-art-list">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      ) : null;
    }
    case 'image': {
      const src = safeHref(block.src, '');
      return src ? (
        <figure className="blg-art-figure">
          <img src={src} alt={block.alt || ''} loading="lazy" />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      ) : null;
    }
    default:
      return String(block.text || '')
        .split(/\n{2,}/)
        .filter((p) => p.trim())
        .map((p, i) => (
          <p key={i} className="blg-art-p">
            {p}
          </p>
        ));
  }
}

export default function BlogPost() {
  const { slug } = useParams();
  const blog = useSection('blog');
  const posts = publishedPosts(blog.posts);
  const post = posts.find((p) => p.slug === slug);

  useEffect(() => {
    if (!post) return undefined;
    const prev = document.title;
    document.title = `${post.title} | Rubber Hills Kindergarten`;
    return () => {
      document.title = prev;
    };
  }, [post]);

  if (!post) {
    return (
      <div className="page-blog">
        <section className="blg-hero">
          <div className="container blg-hero-inner">
            <div className="blg-empty">
              <Sprout size={40} />
              <h2>Story not found</h2>
              <p>This story may have been moved or is no longer available.</p>
              <Link to="/blog" className="blg-btn">
                <ArrowLeft size={16} /> All stories
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const cover = safeHref(post.cover?.src, '');
  const more = posts.filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <div className="page-blog">
      <FloatingLeaves />
      <article className="blg-article">
        <div className="container blg-article-inner">
          <Link to="/blog" className="blg-back">
            <ArrowLeft size={16} /> All stories
          </Link>
          <h1 className="blg-art-title">{post.title}</h1>
          <div className="blg-meta blg-art-meta">
            {post.author && (
              <span>
                <User size={15} /> {post.author}
              </span>
            )}
            {post.date && (
              <span>
                <CalendarDays size={15} /> {formatDate(post.date)}
              </span>
            )}
            <span>
              <Clock size={15} /> {readingMinutes(post)} min read
            </span>
          </div>
          {cover && (
            <div className="blg-art-cover">
              <img src={cover} alt={post.cover?.alt || ''} />
            </div>
          )}
          <div className="blg-art-body">
            {post.excerpt && <p className="blg-art-lead">{post.excerpt}</p>}
            {(post.blocks || []).map((block, i) => (
              <Block key={block.id || i} block={block} />
            ))}
          </div>
        </div>
      </article>

      {more.length > 0 && (
        <section className="blg-more">
          <div className="container">
            <h2 className="blg-more-title">More stories</h2>
            <div className="blg-grid">
              {more.map((p) => (
                <Link key={p.id || p.slug} to={`/blog/${p.slug}`} className="blg-card">
                  <div className="blg-card-cover">
                    {safeHref(p.cover?.src, '') ? (
                      <img src={safeHref(p.cover?.src, '')} alt={p.cover?.alt || ''} loading="lazy" />
                    ) : (
                      <div className="blg-cover-fallback" aria-hidden="true">
                        <Sprout size={38} />
                      </div>
                    )}
                  </div>
                  <div className="blg-card-body">
                    <div className="blg-meta">{p.date && <span>{formatDate(p.date)}</span>}</div>
                    <h3 className="blg-card-title">{p.title}</h3>
                    <span className="blg-read-more">
                      Read story <ArrowRight size={16} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
