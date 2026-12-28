import { describe, expect, it } from 'vitest';
import { calculatePercentWatched, progressService } from '@/services/progressService';
import { parseImportSources } from '@/services/videoSourceService';
import { AUTHORIZED_CATALOG_ITEMS } from '@/data/authorizedCatalog';

describe('progresso, favoritos e importação de fontes', () => {
  it('calcula percentual e marca como concluído após 90%', async () => {
    expect(calculatePercentWatched(45, 100)).toBe(45);
    const saved = await progressService.saveProgress({
      profileId: 'demo-profile-admin',
      tmdbId: 10378,
      mediaType: 'movie',
      title: 'Big Buck Bunny',
      posterPath: null,
      backdropPath: null,
      currentSeconds: 92,
      durationSeconds: 100,
      genreIds: [16],
    });
    expect(saved.completed).toBe(true);
    expect(saved.percentWatched).toBe(92);
  });

  it('mantém favoritos isolados entre perfis', async () => {
    const movie = AUTHORIZED_CATALOG_ITEMS[0];
    await progressService.toggleFavorite('demo-profile-admin', movie);

    const adminFavs = await progressService.listFavorites('demo-profile-admin');
    const kidsFavs = await progressService.listFavorites('demo-profile-kids');
    expect(adminFavs).toHaveLength(1);
    expect(kidsFavs).toHaveLength(0);
  });

  it('valida importação em lote CSV e JSON rejeitando URLs inseguras', () => {
    const csv = [
      'tmdb_id,media_type,title,url,playback_type,language,quality,server_name,priority',
      '10378,movie,Big Buck Bunny,/media/cinehouse-demo.mp4,mp4,pt-BR,720p,Local,1',
      '45745,movie,Malicioso,javascript:alert(1),mp4,pt-BR,720p,Inseguro,1',
    ].join('\n');

    const rows = parseImportSources(csv, 'csv');
    expect(rows).toHaveLength(2);
    expect(rows[0].valid).toBe(true);
    expect(rows[1].valid).toBe(false);

    const jsonRows = parseImportSources(
      JSON.stringify([{ tmdb_id: 130925, media_type: 'movie', url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', playback_type: 'hls' }]),
      'json'
    );
    expect(jsonRows[0].valid).toBe(true);
  });
});
