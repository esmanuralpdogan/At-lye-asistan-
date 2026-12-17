# Yapay Zekâ Asistanı Talimatları: Atölye Asistanı

Proje: KOBİ'ler için yapay zekâ destekli bakım ve arıza takip platformu.
Yığın: Next.js (App Router), TypeScript strict, PostgreSQL, Prisma, Tailwind CSS, shadcn/ui, Claude API.

## Çalışma düzeni
- Sadece istenen faz dosyasını (`yol-haritasi/faz-N.md`) uygula. Başka fazın işine geçme.
- Başlamadan `YOL_HARITASI.md` ve `.cursor/rules/` dosyalarını oku.
- Her faz sonunda `npm run lint` ve `npm run build` hatasız çalışmalı.
- Emin olmadığın kütüphane davranışını tahmin etme, resmi dokümana bak.
- Yeni bağımlılığı gerekçesiz ekleme.

## Dört temel ilke (kuralların ayrıntısı `.cursor/rules/` içinde)
1. Güvenlik 2. Performans ve hız 3. Kullanıcı deneyimi (UX) 4. Front-end tasarım kalitesi

Arayüz metinleri Türkçe, kod ve değişken adları İngilizce olur.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
