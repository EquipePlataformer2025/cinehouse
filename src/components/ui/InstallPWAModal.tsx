import { Download, Share, PlusSquare, X, CheckCircle2 } from 'lucide-react';
import { useUIStore } from '@/stores/useUIStore';
import { usePWAInstall } from '@/hooks/usePWAInstall';

export function InstallPWAModal() {
  const open = useUIStore((s) => s.installModalOpen);
  const setOpen = useUIStore((s) => s.setInstallModalOpen);
  const pushToast = useUIStore((s) => s.pushToast);
  const { isInstalled, isIOS, canPrompt, promptInstall } = usePWAInstall();

  if (!open) return null;

  const handleInstall = async () => {
    const result = await promptInstall();
    if (result === 'accepted') {
      pushToast('CineHouse instalado com sucesso!', 'success');
      setOpen(false);
    } else if (result === 'unavailable') {
      pushToast('Use o menu do navegador e clique em "Instalar aplicativo".', 'info');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Instalar CineHouse"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-cinema">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon-192x192.png"
              alt="CineHouse"
              className="h-12 w-12 rounded-xl border border-border"
            />
            <div>
              <h2 className="text-lg font-bold text-white">Instalar CineHouse</h2>
              <p className="text-xs text-muted">Experiência em tela cheia, sem barra do navegador</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-muted hover:bg-card hover:text-white transition-colors"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isInstalled ? (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>O CineHouse já está instalado neste dispositivo.</span>
          </div>
        ) : isIOS ? (
          <div className="space-y-3 text-sm text-muted">
            <p className="text-white font-medium">Como instalar no iPhone ou iPad (Safari):</p>
            <ol className="space-y-2.5 list-decimal list-inside">
              <li className="flex items-center gap-2">
                <span>Toque no botão</span>
                <Share className="inline h-4 w-4 text-white" />
                <strong className="text-white">Compartilhar</strong> na barra do Safari.
              </li>
              <li className="flex items-center gap-2">
                <span>Role para baixo e toque em</span>
                <PlusSquare className="inline h-4 w-4 text-white" />
                <strong className="text-white">Adicionar à Tela de Início</strong>.
              </li>
              <li>
                Confirme tocando em <strong className="text-white">Adicionar</strong> no canto superior direito.
              </li>
            </ol>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Adicione o CineHouse à sua tela inicial ou área de trabalho para abrir mais rápido,
              com suporte offline básico para a interface.
            </p>
            {canPrompt ? (
              <button
                type="button"
                onClick={handleInstall}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-hover transition-colors"
              >
                <Download className="h-4 w-4" />
                Instalar agora
              </button>
            ) : (
              <div className="rounded-xl border border-border bg-card p-3.5 text-xs text-muted leading-relaxed">
                No computador (Chrome, Edge ou Brave), clique no ícone de instalação na barra de
                endereço. No Android, abra o menu <strong className="text-white">⋮</strong> e toque em{' '}
                <strong className="text-white">Instalar aplicativo</strong>.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
