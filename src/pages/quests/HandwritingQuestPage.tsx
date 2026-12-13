import { ChangeEvent, PointerEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eraser,
  ImagePlus,
  PenTool,
  ShieldAlert,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import { ASSET_PATHS, HANDWRITING_LETTERS } from '../../data/sampleData';
import { ChildProfile, HandwritingAnalysisRecord } from '../../types/app';
import { playSuccessChime, speakText } from '../../utils/soundEffects';
import { MascotImage } from '../../components/MascotImage';

interface HandwritingQuestPageProps {
  child: ChildProfile | null;
  handwritingAnalyses?: HandwritingAnalysisRecord[];
  onBack: () => void;
  backLabel?: string;
  onSaveHandwritingSample: (payload: {
    sourceType: 'canvas' | 'upload';
    targetLetter: string;
    fileName?: string | null;
    previewDataUrl: string;
    modelImageDataUrl?: string;
  }) => Promise<HandwritingAnalysisRecord | void>;
  onRetryHandwritingAnalysis: (analysisId: string) => Promise<HandwritingAnalysisRecord>;
}

const BRUSH_COLORS = [
  { name: 'Berry', hex: '#E11D48' },
  { name: 'Ocean', hex: '#0284C7' },
  { name: 'Forest', hex: '#059669' },
  { name: 'Plum', hex: '#6D28D9' },
];

export function HandwritingQuestPage({
  child,
  handwritingAnalyses = [],
  onBack,
  backLabel = 'Back to Adventure Map',
  onSaveHandwritingSample,
  onRetryHandwritingAnalysis,
}: HandwritingQuestPageProps) {
  const [mode, setMode] = useState<'canvas' | 'upload'>('canvas');
  const [letterIdx, setLetterIdx] = useState(0);
  const [customTarget, setCustomTarget] = useState('');
  const [brushColor, setBrushColor] = useState(BRUSH_COLORS[1].hex);
  const [hasDrawnInk, setHasDrawnInk] = useState(false);

  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [latestSaved, setLatestSaved] = useState<HandwritingAnalysisRecord | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const item = HANDWRITING_LETTERS[letterIdx];
  const effectiveTarget = customTarget.trim() || item.letter;

  const drawGuideCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;

    ctx.strokeStyle = '#93C5FD';
    ctx.beginPath();
    ctx.moveTo(20, 65);
    ctx.lineTo(canvas.width - 20, 65);
    ctx.stroke();

    ctx.strokeStyle = '#6EE7B7';
    ctx.beginPath();
    ctx.moveTo(20, 185);
    ctx.lineTo(canvas.width - 20, 185);
    ctx.stroke();

    ctx.strokeStyle = '#FCD34D';
    ctx.beginPath();
    ctx.moveTo(20, 265);
    ctx.lineTo(canvas.width - 20, 265);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.font = 'bold 150px Fredoka, Lexend, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.fillText(effectiveTarget, canvas.width / 2, 165);
    ctx.restore();

    const modelCanvas = modelCanvasRef.current;
    const modelContext = modelCanvas?.getContext('2d');
    if (modelContext && modelCanvas) {
      modelContext.clearRect(0, 0, modelCanvas.width, modelCanvas.height);
    }
  };

  useEffect(() => {
    setHasDrawnInk(false);
    setSubmitError('');
    if (mode === 'canvas') {
      drawGuideCanvas();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letterIdx, customTarget, mode]);

  const getPointerPos = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    setHasDrawnInk(true);
    setSubmitError('');
    const pos = getPointerPos(e);

    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = brushColor;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }
    const modelContext = modelCanvasRef.current?.getContext('2d');
    if (modelContext) {
      modelContext.strokeStyle = brushColor;
      modelContext.lineWidth = 11;
      modelContext.lineCap = 'round';
      modelContext.lineJoin = 'round';
      modelContext.beginPath();
      modelContext.moveTo(pos.x, pos.y);
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const pos = getPointerPos(e);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    }
    const modelContext = modelCanvasRef.current?.getContext('2d');
    if (modelContext) {
      modelContext.lineTo(pos.x, pos.y);
      modelContext.stroke();
    }
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleClear = () => {
    setHasDrawnInk(false);
    setSubmitError('');
    drawGuideCanvas();
  };

  const handleUploadFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubmitError('');
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      setSubmitError('Please select a PNG, JPG, or WEBP image file.');
      return;
    }
    if (file.size > 1_500_000) {
      setSubmitError('Please choose a handwriting image smaller than 1.5 MB.');
      return;
    }
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      setUploadedPreviewUrl(dataUrl);
      setUploadedFileName(file.name);
    } catch {
      setSubmitError('Could not read that image file. Please try another PNG or JPG.');
    }
  };

  const handleSubmitSample = async () => {
    setSubmitError('');
    let dataUrl: string | null = null;
    let fileName: string | null = null;
    let modelImageDataUrl: string | undefined;

    if (mode === 'canvas') {
      if (!hasDrawnInk) {
        setSubmitError('Please write or draw in the writing area before submitting.');
        return;
      }
      dataUrl = canvasRef.current?.toDataURL('image/png') ?? null;
      modelImageDataUrl = modelCanvasRef.current?.toDataURL('image/png');
      fileName = `writing-${effectiveTarget.replace(/[^a-zA-Z0-9_-]/g, '') || 'sample'}.png`;
    } else {
      if (!uploadedPreviewUrl) {
        setSubmitError('Please choose a handwriting image to upload before submitting.');
        return;
      }
      dataUrl = uploadedPreviewUrl;
      fileName = uploadedFileName;
    }

    if (!dataUrl) {
      setSubmitError('Handwriting image preview is unavailable.');
      return;
    }

    setSubmitting(true);
    try {
      const savedRecord = await onSaveHandwritingSample({
        sourceType: mode,
        targetLetter: effectiveTarget,
        fileName,
        previewDataUrl: dataUrl,
        modelImageDataUrl,
      });
      if (savedRecord) {
        setLatestSaved(savedRecord);
      }
      playSuccessChime();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save handwriting sample.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayedRecord = latestSaved || handwritingAnalyses[0] || null;
  const modelResult = displayedRecord?.modelResult;
  const modelPrediction = modelResult?.prediction ?? displayedRecord?.modelPrediction ?? null;
  const modelConfidence = modelResult?.confidence ?? displayedRecord?.modelConfidence ?? null;
  const modelAvailable = modelResult?.available ?? modelPrediction !== null;
  const [retrying, setRetrying] = useState(false);
  const handleRetry = async () => {
    if (!displayedRecord) return;
    setRetrying(true);
    setSubmitError('');
    try {
      const retried = await onRetryHandwritingAnalysis(displayedRecord.id);
      setLatestSaved(retried);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to retry handwriting analysis.');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="btn-tactile inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/90 border border-[#FDA4AF] text-sm font-display font-bold text-[#475569] hover:text-[#1E293B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('canvas')}
            className={`btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-display font-bold border-2 cursor-pointer ${
              mode === 'canvas'
                ? 'bg-[#E11D48] text-white border-[#9F1239]'
                : 'bg-white text-[#475569] border-[#FECDD3]'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Write on Screen</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`btn-tactile inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-display font-bold border-2 cursor-pointer ${
              mode === 'upload'
                ? 'bg-[#6D28D9] text-white border-[#4C1D95]'
                : 'bg-white text-[#475569] border-[#DDD6FE]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Image</span>
          </button>
        </div>

        {child && (
          <span className="font-mono text-xs font-bold px-3.5 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857]">
            Student ID: {child.studentCode}
          </span>
        )}
      </div>

      {/* Panda Artist Scene Banner */}
      <div className="game-card relative rounded-[2rem] overflow-hidden border-3 border-white h-36 sm:h-44 bg-[#FFE4E6]">
        <MascotImage
          src={ASSET_PATHS.pandaArtist}
          alt="Panda cub holding a paintbrush in a sunny meadow"
          fallbackTitle="Handwriting Assessment"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#881337]/80 via-[#881337]/35 to-transparent flex items-center px-6 sm:px-8">
          <div className="text-white space-y-1">
            <p className="text-xs font-bold text-[#FECDD3]">
              Handwriting Assessment Module · Python OpenCV Integration
            </p>
            <h1 className="font-display font-bold text-2xl sm:text-3xl">
              {mode === 'canvas'
                ? `Write or Draw “${effectiveTarget}” on Screen`
                : `Upload Handwriting Sample for “${effectiveTarget}”`}
            </h1>
          </div>
        </div>
      </div>

      {/* Non-Diagnostic Disclaimer */}
      <div className="rounded-3xl bg-[#FFFBEB] border-2 border-[#FCD34D] p-4 sm:p-5 flex items-start gap-3.5 shadow-xs">
        <ShieldAlert className="w-6 h-6 text-[#D97706] shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-[#78350F] leading-relaxed">
          <strong className="font-display font-bold block">
            Handwriting Alone Cannot Diagnose Dyslexia
          </strong>
          Handwriting features (shape, spacing, alignment, size consistency, possible reversals, and image quality) are supplementary educational indicators only and never replace a full literacy screening or professional clinical evaluation.
        </div>
      </div>

      {/* Target Letter / Word Picker */}
      <div className="game-card rounded-[2.25rem] bg-gradient-to-b from-[#FFFDF7] to-[#FFE4E6]/50 border-3 border-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {HANDWRITING_LETTERS.map((entry, idx) => (
              <button
                key={entry.letter}
                type="button"
                onClick={() => {
                  setLetterIdx(idx);
                  setCustomTarget('');
                }}
                className={`btn-tactile px-4 py-2 rounded-2xl font-display font-bold text-base border-2 cursor-pointer ${
                  !customTarget && letterIdx === idx
                    ? 'bg-[#E11D48] text-white border-[#9F1239]'
                    : 'bg-white text-[#1E293B] border-[#FECDD3]'
                }`}
              >
                {entry.emoji} {entry.letter}
              </button>
            ))}
            <input
              type="text"
              value={customTarget}
              maxLength={24}
              onChange={(e) => setCustomTarget(e.target.value)}
              placeholder="Or type word (e.g. bed)"
              className="px-3.5 py-2 rounded-2xl bg-white border-2 border-[#FECDD3] text-sm font-semibold text-[#1E293B] w-48"
              aria-label="Custom handwriting word or letter"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              speakText(
                `Write or upload a sample for ${effectiveTarget}. ${!customTarget ? item.guideTip : ''}`
              )
            }
            className="btn-tactile inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-b from-[#FB7185] to-[#E11D48] text-white font-display font-bold text-sm border-b-4 border-[#9F1239] shrink-0 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>Hear Tip</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            {mode === 'canvas' ? (
              <div className="p-3 rounded-[2rem] bg-[#FDE68A] border-3 border-[#F59E0B] shadow-md">
                <canvas
                  ref={canvasRef}
                  width={540}
                  height={320}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="w-full h-auto rounded-2xl border-2 border-white bg-[#FFFDF9] touch-none cursor-crosshair shadow-inner"
                />
                <canvas
                  ref={modelCanvasRef}
                  width={540}
                  height={320}
                  className="hidden"
                  aria-hidden="true"
                />
              </div>
            ) : (
              <label className="block rounded-[2rem] border-3 border-dashed border-[#C4B5FD] bg-white/95 p-8 text-center space-y-4 cursor-pointer hover:bg-[#F5F3FF]/60 transition-colors">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleUploadFile(e)}
                  className="hidden"
                />
                {uploadedPreviewUrl ? (
                  <div className="space-y-3">
                    <img
                      src={uploadedPreviewUrl}
                      alt="Selected handwriting upload preview"
                      className="max-h-64 mx-auto rounded-2xl border-2 border-[#DDD6FE] object-contain bg-white p-2"
                    />
                    <p className="text-xs font-bold text-[#6D28D9]">
                      {uploadedFileName} · Click here to choose a different photo
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 py-8">
                    <div className="w-16 h-16 rounded-2xl bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center mx-auto">
                      <ImagePlus className="w-8 h-8" />
                    </div>
                    <p className="font-display font-bold text-lg text-[#1E293B]">
                      Click to choose a handwriting photo (PNG, JPG, or WEBP)
                    </p>
                    <p className="text-xs text-[#475569] max-w-md mx-auto">
                      Take a clear photo on plain paper, preview it here, and press Submit Handwriting Sample.
                    </p>
                  </div>
                )}
              </label>
            )}
          </div>

          <div className="lg:col-span-4 space-y-4">
            {mode === 'canvas' && (
              <>
                <div className="rounded-3xl bg-white border-2 border-[#FECDD3] p-4 space-y-3">
                  <p className="text-xs font-display font-bold text-[#475569]">Pick Ink Color</p>
                  <div className="flex items-center gap-3">
                    {BRUSH_COLORS.map((color) => (
                      <button
                        key={color.hex}
                        type="button"
                        onClick={() => setBrushColor(color.hex)}
                        aria-label={color.name}
                        className={`w-10 h-10 rounded-full border-3 cursor-pointer transition-transform ${
                          brushColor === color.hex
                            ? 'scale-115 border-[#1E293B] ring-3 ring-[#FECDD3]'
                            : 'border-white shadow-sm'
                        }`}
                        style={{ backgroundColor: color.hex }}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClear}
                  className="btn-tactile w-full py-3 rounded-2xl bg-white hover:bg-[#F8FAFC] border-2 border-[#E2E8F0] text-[#334155] font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Eraser className="w-4 h-4" />
                  <span>Clear Writing Area</span>
                </button>
              </>
            )}

            {submitError && (
              <div className="rounded-2xl bg-[#FFE4E6] border border-[#FDA4AF] px-4 py-3 text-xs font-semibold text-[#9F1239] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              aria-busy={submitting}
              onClick={() => void handleSubmitSample()}
              className="btn-tactile w-full py-4 rounded-2xl bg-gradient-to-b from-[#7C3AED] to-[#5B21B6] text-white font-display font-bold text-base border-b-[5px] border-[#3B0764] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-5 h-5" />
              <span>{submitting ? 'Saving & running OpenCV/YOLO analysis...' : 'Submit Handwriting Sample'}</span>
            </button>
            {submitting && (
              <p role="status" className="text-xs font-semibold text-[#5B21B6] text-center">
                Sending this sample to the Python handwriting analysis service…
              </p>
            )}

            <div className="rounded-2xl bg-white/90 border border-[#E2E8F0] p-3.5 text-xs text-[#475569] leading-relaxed">
              Your drawing or uploaded photo is saved securely to Student ID{' '}
              <strong className="font-mono text-[#1E293B]">{child?.studentCode}</strong> and sent to the Python OpenCV processor.
            </div>
          </div>
        </div>
      </div>

      {/* Latest Submitted Sample & Honest Analysis Status */}
      {displayedRecord && (
        <section className="game-card rounded-[2.25rem] bg-white/95 border-3 border-white p-6 sm:p-8 space-y-5 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-2xl text-[#1E293B]">
                Submitted Sample: &ldquo;{displayedRecord.targetLetter}&rdquo;
              </h2>
              <p className="text-xs text-[#64748B]">
                Student ID: {displayedRecord.studentCode || child?.studentCode} · Source:{' '}
                {displayedRecord.sourceType === 'upload' ? 'Uploaded Image' : 'On-Screen Writing Area'} ·{' '}
                {new Date(displayedRecord.createdAtIso).toLocaleString()}
              </p>
            </div>

            {displayedRecord.analysisStatus === 'completed' ? (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#D1FAE5] border border-[#6EE7B7] text-xs font-display font-bold text-[#065F46]">
                <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                <span>OpenCV Analysis Complete</span>
              </span>
            ) : displayedRecord.analysisStatus === 'processing' ? (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#DBEAFE] border border-[#93C5FD] text-xs font-display font-bold text-[#1E40AF]">
                <Clock className="w-4 h-4" />
                <span>Processing</span>
              </span>
            ) : displayedRecord.analysisStatus === 'failed' ? (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#FEE2E2] border border-[#FCA5A5] text-xs font-display font-bold text-[#991B1B]">
                <AlertCircle className="w-4 h-4" />
                <span>Analysis Failed</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#FEF3C7] border border-[#FCD34D] text-xs font-display font-bold text-[#92400E]">
                <Clock className="w-4 h-4 text-[#D97706]" />
                <span>Analysis pending</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 rounded-2xl bg-[#F8FAFC] border-2 border-[#E2E8F0] p-3">
              {displayedRecord.previewDataUrl ? (
                <img
                  src={displayedRecord.previewDataUrl}
                  alt={`Submitted handwriting sample for ${displayedRecord.targetLetter}`}
                  className="w-full max-h-60 object-contain rounded-xl bg-white"
                />
              ) : (
                <p className="text-xs text-[#64748B] p-8 text-center">No image preview recorded.</p>
              )}
            </div>

            <div className="md:col-span-7 space-y-4">
              <p className="text-sm text-[#334155] leading-relaxed bg-[#F8FAFC] rounded-2xl p-4 border border-[#E2E8F0]">
                {displayedRecord.feedbackText}
              </p>

              {displayedRecord.analysisStatus === 'pending' || displayedRecord.analysisStatus === 'processing' ? (
                <div className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] p-4 text-xs text-[#92400E] space-y-1">
                  <p className="font-display font-bold text-sm">
                    {displayedRecord.analysisStatus === 'processing' ? 'Processing' : 'Analysis pending'}
                  </p>
                  <p>
                    No fake scores are generated. Measurable features and a model prediction will appear only when the real Python/OpenCV processing and a trained model are available.
                  </p>
                </div>
              ) : displayedRecord.analysisStatus === 'failed' ? (
                <div className="rounded-2xl bg-[#FEF2F2] border border-[#FCA5A5] p-4 text-xs text-[#991B1B] space-y-3">
                  <p className="font-display font-bold text-sm">Analysis failed</p>
                  <p>{displayedRecord.errorInformation || 'The Python OpenCV service could not process this image.'}</p>
                  <button
                    type="button"
                    disabled={retrying}
                    onClick={() => void handleRetry()}
                    className="btn-tactile px-4 py-2 rounded-xl bg-white border border-[#FCA5A5] text-[#991B1B] font-bold disabled:opacity-60"
                  >
                    {retrying ? 'Retrying...' : 'Retry Analysis'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  {Object.entries(displayedRecord.extractedFeatures)
                    .filter(([key, value]) => key !== 'model' && (typeof value === 'number' || value === null))
                    .map(([key, value]) => (
                      <div key={key} className="rounded-xl bg-[#F0FDFA] border border-[#99F6E4] p-3">
                        <span className="text-[#64748B] block capitalize">{key.replace(/_/g, ' ')}</span>
                        <span className="font-display font-bold text-base text-[#0F766E]">
                          {typeof value === 'number' ? String(value) : 'Unavailable'}
                        </span>
                      </div>
                    ))}
                </div>
              )}
              {displayedRecord.analysisStatus === 'completed' && (
                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-xs text-[#475569] space-y-1">
                  <p className="font-display font-bold text-sm text-[#334155]">Experimental YOLO handwriting pattern detection</p>
                  <p className="font-semibold text-[#92400E]">
                    Not validated against manually verified real-handwriting labels.
                  </p>
                  {modelAvailable ? (
                    <>
                      {modelResult?.error ? (
                        <p>Model loaded, but inference failed: {modelResult.error}</p>
                      ) : modelPrediction ? (
                        <p>Detected handwriting pattern: {modelPrediction}</p>
                      ) : (
                        <p>The model is loaded, but no handwriting patterns were detected in this image.</p>
                      )}
                      <p>
                        Confidence:{' '}
                        {typeof modelConfidence === 'number'
                          ? `${(modelConfidence * 100).toFixed(1)}%`
                          : 'Unavailable'}
                      </p>
                      {typeof modelResult?.confidenceThreshold === 'number' && (
                        <p>Production confidence threshold: {(modelResult.confidenceThreshold * 100).toFixed(0)}%</p>
                      )}
                      <p>Model version: {modelResult?.version ?? displayedRecord.modelVersion ?? 'Unavailable'}</p>
                      {modelResult?.detectionCounts && (
                        <p>
                          Detection counts:{' '}
                          {Object.entries(modelResult.detectionCounts ?? {})
                            .map(([name, count]) => `${name}: ${count}`)
                            .join(' · ')}
                        </p>
                      )}
                      {(modelResult?.detections ?? []).map((detection, index) => (
                        <p key={`${detection.classId}-${index}`}>
                          {detection.className} · {(detection.confidence * 100).toFixed(1)}% · box (
                          {detection.bbox.x1}, {detection.bbox.y1})–({detection.bbox.x2}, {detection.bbox.y2})
                        </p>
                      ))}
                      {modelResult?.preprocessing && (
                        <p>
                          Model input: {modelResult.preprocessing.method}
                          {modelResult.preprocessing.diagnostics.modelInput
                            ? ` · ${modelResult.preprocessing.diagnostics.modelInput}`
                            : ''}
                        </p>
                      )}
                    </>
                  ) : (
                    <p>
                      {modelResult?.error
                        ? `The trained handwriting model is unavailable: ${modelResult.error}`
                        : 'Model availability was not recorded for this saved sample. Resubmit it to receive the current model result.'}
                    </p>
                  )}
                  {displayedRecord.analysisDate && (
                    <p>Analysis date: {new Date(displayedRecord.analysisDate).toLocaleString()}</p>
                  )}
                  <p className="pt-1 text-[#64748B]">
                    These labels describe handwriting patterns only; they do not diagnose dyslexia or identify dyslexia subtypes.
                  </p>
                </div>
              )}
            </div>
          </div>

          {handwritingAnalyses.length > 1 && (
            <div className="pt-2 border-t border-[#E2E8F0]">
              <p className="font-display font-bold text-sm text-[#334155] mb-3">
                All Saved Handwriting Submissions ({handwritingAnalyses.length})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {handwritingAnalyses.map((hw) => (
                  <button
                    key={hw.id}
                    type="button"
                    onClick={() => setLatestSaved(hw)}
                    className="text-left rounded-2xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] p-2.5 space-y-1.5 cursor-pointer"
                  >
                    {hw.previewDataUrl && (
                      <img
                        src={hw.previewDataUrl}
                        alt={`Sample ${hw.targetLetter}`}
                        className="w-full h-20 object-contain rounded-xl bg-white"
                      />
                    )}
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-[#1E293B]">&ldquo;{hw.targetLetter}&rdquo;</span>
                      <span
                        className={
                          hw.analysisStatus === 'completed' ? 'text-[#059669]' : 'text-[#D97706]'
                        }
                      >
                        {hw.analysisStatus === 'completed'
                          ? (hw.smoothnessPct != null ? `${hw.smoothnessPct}%` : 'Completed')
                          : hw.analysisStatus === 'failed'
                            ? 'Failed'
                            : hw.analysisStatus === 'processing'
                              ? 'Processing'
                              : 'Pending'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
