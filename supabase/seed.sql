-- ==============================================================================
-- CineHouse — Seed Opcional de Fontes Autorizadas (Creative Commons / Domínio Público)
-- Execute somente após 001_cinehouse_schema.sql, caso deseje fontes de teste
-- imediatas em produção.
-- ==============================================================================

INSERT INTO public.platform_settings (id, platform_name)
VALUES (1, 'CineHouse')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.video_sources (
  tmdb_id, media_type, season_number, episode_number, title, url, playback_type,
  language, quality, server_name, status, priority, license_note, subtitles
) VALUES
  (
    10378, 'movie', NULL, NULL, 'Big Buck Bunny',
    '/media/cinehouse-demo.mp4',
    'mp4', 'pt-BR', '720p', 'Servidor Local Autorizado', 'active', 1,
    'Creative Commons Attribution 3.0 — Blender Foundation',
    '[{"lang":"pt-BR","label":"Português (BR)","url":"/subtitles/demo-pt-BR.vtt","isDefault":true},{"lang":"en","label":"English","url":"/subtitles/demo-en.vtt"}]'::jsonb
  ),
  (
    45745, 'movie', NULL, NULL, 'Demonstração CC0 (MDN)',
    'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    'mp4', 'en', '720p', 'MDN CC0 Mirror', 'active', 1,
    'Domínio público CC0 — Mozilla Developer Network',
    '[{"lang":"pt-BR","label":"Português (BR)","url":"/subtitles/demo-pt-BR.vtt","isDefault":true}]'::jsonb
  ),
  (
    130925, 'movie', NULL, NULL, 'Tears of Steel (HLS)',
    'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    'hls', 'en', '1080p', 'Mux Test HLS (Big Buck Bunny)', 'active', 1,
    'Creative Commons — Stream HLS público de teste',
    '[{"lang":"pt-BR","label":"Português (BR)","url":"/subtitles/demo-pt-BR.vtt","isDefault":true}]'::jsonb
  )
ON CONFLICT DO NOTHING;
