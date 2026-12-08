import { useEffect, useRef } from 'react';
import { getPlatformBridge } from '../../../platform';
import { backButtonStack } from '../../../services/backButtonStack';
import { useMasterModalStore } from '../../../stores/useMasterModalStore';

export interface UseMasterBackButtonParams {
  showQRModal?: boolean;
  setShowQRModal?: (open: boolean) => void;
  showDiagnosticsModal?: boolean;
  setShowDiagnosticsModal?: (open: boolean) => void;
  showHistoryModal?: boolean;
  setShowHistoryModal?: (open: boolean) => void;
  showCheckpointsModal?: boolean;
  setShowCheckpointsModal?: (open: boolean) => void;
  showQuickMoments?: boolean;
  setShowQuickMoments?: (open: boolean) => void;
  showSummonModal?: boolean;
  setShowSummonModal?: (open: boolean) => void;
  showNewSceneModal?: boolean;
  setShowNewSceneModal?: (open: boolean) => void;
  showNewCharModal?: boolean;
  setShowNewCharModal?: (open: boolean) => void;
  showCampaignPickerModal?: boolean;
  setShowCampaignPickerModal?: (open: boolean) => void;
  showSelectivePublishModal?: boolean;
  setShowSelectivePublishModal?: (open: boolean) => void;
  showCompositorModal?: boolean;
  setShowCompositorModal?: (open: boolean) => void;
  showConversationEditor?: boolean;
  setShowConversationEditor?: (open: boolean) => void;
  showSessionLibraryModal?: boolean;
  setShowSessionLibraryModal?: (open: boolean) => void;
  showManageFavoritesModal?: boolean;
  setShowManageFavoritesModal?: (open: boolean) => void;
  showRevelationJournalModal?: boolean;
  setShowRevelationJournalModal?: (open: boolean) => void;
  showSessionPrepWizardModal?: boolean;
  setShowSessionPrepWizardModal?: (open: boolean) => void;
  showHandoutViewerModal?: boolean;
  setShowHandoutViewerModal?: (open: boolean) => void;
  showCampaignRecapModal?: boolean;
  setShowCampaignRecapModal?: (open: boolean) => void;
  showSoundboardModal?: boolean;
  setShowSoundboardModal?: (open: boolean) => void;
  showLightingPresetsModal?: boolean;
  setShowLightingPresetsModal?: (open: boolean) => void;
  showChronicleExportModal?: boolean;
  setShowChronicleExportModal?: (open: boolean) => void;
  showReadinessModal?: boolean;
  setShowReadinessModal?: (open: boolean) => void;
  showFullScreenPreview?: boolean;
  setShowFullScreenPreview?: (open: boolean) => void;
  activeTab: string;
  setActiveTab: (tab: any) => void;
}

/**
 * Handles Android hardware/gesture Back Button in MasterController without
 * subscribing the parent component to Zustand modal state updates.
 */
export const useMasterBackButton = (params: UseMasterBackButtonParams) => {
  const paramsRef = useRef(params);

  useEffect(() => {
    paramsRef.current = params;
  });

  useEffect(() => {
    const bridge = getPlatformBridge();
    bridge.screen.setOrientation('unlocked');

    const unbindBack = bridge.lifecycle.onBackButton(() => {
      const consumedByStack = backButtonStack.dispatchBack();
      if (consumedByStack) return true;

      const p = paramsRef.current;
      const s = useMasterModalStore.getState();

      const modalChecks: Array<[boolean, (open: boolean) => void]> = [
        [p.showQRModal ?? s.showQRModal, p.setShowQRModal ?? s.setShowQRModal],
        [p.showDiagnosticsModal ?? s.showDiagnosticsModal, p.setShowDiagnosticsModal ?? s.setShowDiagnosticsModal],
        [p.showHistoryModal ?? s.showHistoryModal, p.setShowHistoryModal ?? s.setShowHistoryModal],
        [p.showCheckpointsModal ?? s.showCheckpointsModal, p.setShowCheckpointsModal ?? s.setShowCheckpointsModal],
        [p.showQuickMoments ?? s.showQuickMoments, p.setShowQuickMoments ?? s.setShowQuickMoments],
        [p.showSummonModal ?? s.showSummonModal, p.setShowSummonModal ?? s.setShowSummonModal],
        [p.showNewSceneModal ?? s.showNewSceneModal, p.setShowNewSceneModal ?? s.setShowNewSceneModal],
        [p.showNewCharModal ?? s.showNewCharModal, p.setShowNewCharModal ?? s.setShowNewCharModal],
        [p.showCampaignPickerModal ?? s.showCampaignPickerModal, p.setShowCampaignPickerModal ?? s.setShowCampaignPickerModal],
        [p.showSelectivePublishModal ?? s.showSelectivePublishModal, p.setShowSelectivePublishModal ?? s.setShowSelectivePublishModal],
        [p.showCompositorModal ?? s.showCompositorModal, p.setShowCompositorModal ?? s.setShowCompositorModal],
        [p.showConversationEditor ?? s.showConversationEditor, p.setShowConversationEditor ?? s.setShowConversationEditor],
        [p.showSessionLibraryModal ?? s.showSessionLibraryModal, p.setShowSessionLibraryModal ?? s.setShowSessionLibraryModal],
        [p.showManageFavoritesModal ?? s.showManageFavoritesModal, p.setShowManageFavoritesModal ?? s.setShowManageFavoritesModal],
        [p.showRevelationJournalModal ?? s.showRevelationJournalModal, p.setShowRevelationJournalModal ?? s.setShowRevelationJournalModal],
        [p.showSessionPrepWizardModal ?? s.showSessionPrepWizardModal, p.setShowSessionPrepWizardModal ?? s.setShowSessionPrepWizardModal],
        [p.showHandoutViewerModal ?? s.showHandoutViewerModal, p.setShowHandoutViewerModal ?? s.setShowHandoutViewerModal],
        [p.showCampaignRecapModal ?? s.showCampaignRecapModal, p.setShowCampaignRecapModal ?? s.setShowCampaignRecapModal],
        [p.showSoundboardModal ?? s.showSoundboardModal, p.setShowSoundboardModal ?? s.setShowSoundboardModal],
        [p.showLightingPresetsModal ?? s.showLightingPresetsModal, p.setShowLightingPresetsModal ?? s.setShowLightingPresetsModal],
        [p.showChronicleExportModal ?? s.showChronicleExportModal, p.setShowChronicleExportModal ?? s.setShowChronicleExportModal],
        [p.showReadinessModal ?? s.showReadinessModal, p.setShowReadinessModal ?? s.setShowReadinessModal],
        [p.showFullScreenPreview ?? s.showFullScreenPreview, p.setShowFullScreenPreview ?? s.setShowFullScreenPreview],
      ];

      for (const [isOpen, setOpen] of modalChecks) {
        if (isOpen) {
          setOpen(false);
          return true;
        }
      }

      if (p.activeTab !== 'live') {
        p.setActiveTab('live');
        return true;
      }

      return false;
    });

    return () => {
      unbindBack();
    };
  }, []);
};
