import type { StoredAsset } from '../../../db';
import type { OptimizedImageResult } from '../../../utils/imageOptimizer';
import type { VideoValidationResult } from '../../../utils/videoOptimizer';

export interface SelectedAssetResult {
  url: string;
  name: string;
  type?: 'image' | 'video';
  hasOriginal?: boolean;
  dimensions?: { width: number; height: number };
  sourceDimensions?: { width: number; height: number };
  originalSize?: number;
  optimizedSize?: number;
  videoAssetId?: string;
  posterUrl?: string;
  durationSeconds?: number;
}

export type AssetPickerMode = 'background' | 'character' | 'prop' | 'all';

export type AssetPickerLibraryAsset = Omit<StoredAsset, 'originalDataUrl'> & { hasOriginal: boolean };

export interface AssetPickerDeviceTabProps {
  mode: AssetPickerMode;
  libraryImportMode?: boolean;
  previewUrl: string;
  setPreviewUrl: (url: string) => void;
  assetName: string;
  setAssetName: (name: string) => void;
  errorMessage: string | null;
  setErrorMessage: (msg: string | null) => void;
  isProcessing: boolean;
  setIsProcessing: (val: boolean) => void;
  optimizedResult: OptimizedImageResult | null;
  setOptimizedResult: React.Dispatch<React.SetStateAction<OptimizedImageResult | null>>;
  keepOriginal: boolean;
  setKeepOriginal: (val: boolean) => void;
  selectedImageFile: File | null;
  setSelectedImageFile: (file: File | null) => void;
  isSelectedImageFile: (file: File) => boolean;
  isVideoSelected: boolean;
  setIsVideoSelected: (val: boolean) => void;
  videoFile: File | null;
  setVideoFile: (file: File | null) => void;
  videoValidation: VideoValidationResult | null;
  setVideoValidation: (val: VideoValidationResult | null) => void;
  videoPosterDataUrl: string | null;
  setVideoPosterDataUrl: (url: string | null) => void;
  videoObjectUrl: string | null;
  setVideoObjectUrl: (url: string | null) => void;
  onConfirmUpload: () => void;
}

export interface AssetPickerLibraryTabProps {
  mode: AssetPickerMode;
  storedAssets: AssetPickerLibraryAsset[];
  browseOnly?: boolean;
  selectedAssetId?: string | null;
  resolvingImageMetadataId?: string | null;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  filterType: 'all' | 'image' | 'video';
  setFilterType: (ft: 'all' | 'image' | 'video') => void;
  selectedPackFilter: string;
  setSelectedPackFilter: (p: string) => void;
  qualitySort: 'recent' | 'resolution' | 'originals';
  setQualitySort: (sort: 'recent' | 'resolution' | 'originals') => void;
  originalsOnly: boolean;
  setOriginalsOnly: (only: boolean) => void;
  visibleCount: number;
  setVisibleCount: React.Dispatch<React.SetStateAction<number>>;
  onSelectFromLibrary: (asset: AssetPickerLibraryAsset) => void;
  onPreviewFromLibrary: (asset: AssetPickerLibraryAsset) => void;
  onRequestHigherQuality: (asset: AssetPickerLibraryAsset) => void;
  onOpenResourcePacksModal: () => void;
}

export interface AssetPickerUrlTabProps {
  libraryImportMode?: boolean;
  customUrlInput: string;
  setCustomUrlInput: (url: string) => void;
  assetName: string;
  setAssetName: (name: string) => void;
  isProcessing: boolean;
  onConfirmUrl: () => void;
  onPreviewUrl: () => void;
}
