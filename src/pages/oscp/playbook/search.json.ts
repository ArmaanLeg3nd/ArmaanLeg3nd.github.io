import { playbookSearchPages } from '../../../lib/oscp-playbook.ts';

export async function GET() {
  return new Response(JSON.stringify(await playbookSearchPages()), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
