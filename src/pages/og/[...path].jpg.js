// /og/<page>.jpg and /og/blog/<slug>.jpg, written once per build.
import { CARDS, renderCard } from '../../lib/og.mjs';
import { getPosts } from '../../lib/noan.mjs';

export async function getStaticPaths() {
  const posts = await getPosts();
  return [
    ...Object.entries(CARDS).map(([key, card]) => ({ params: { path: key }, props: { card } })),
    ...posts.map((post) => ({ params: { path: `blog/${post.slug}` }, props: { card: { ...CARDS.blog, text: post.title } } })),
  ];
}

export async function GET({ props }) {
  return new Response(await renderCard(props.card), { headers: { 'Content-Type': 'image/jpeg' } });
}
