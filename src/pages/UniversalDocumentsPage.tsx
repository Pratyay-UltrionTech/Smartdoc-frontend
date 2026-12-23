import { useRef } from 'react'
import UniversalAiInsights from '../components/universal/UniversalAiInsights'
import UniversalCleanedText from '../components/universal/UniversalCleanedText'
import UniversalDemoCards from '../components/universal/UniversalDemoCards'
import UniversalDocumentPreview from '../components/universal/UniversalDocumentPreview'
import UniversalDynamicDataTable from '../components/universal/UniversalDynamicDataTable'
import UniversalEntitiesPanel from '../components/universal/UniversalEntitiesPanel'
import UniversalExportBar from '../components/universal/UniversalExportBar'
import UniversalHistoryPanel from '../components/universal/UniversalHistoryPanel'
import UniversalKeyHighlights from '../components/universal/UniversalKeyHighlights'
import UniversalProcessingWorkflow from '../components/universal/UniversalProcessingWorkflow'
import UniversalQualityCard from '../components/universal/UniversalQualityCard'
import UniversalRawExtractionAccordion from '../components/universal/UniversalRawExtractionAccordion'
import UniversalSummaryCards from '../components/universal/UniversalSummaryCards'
import UniversalUploader from '../components/universal/UniversalUploader'
import { useUniversalDocument } from '../hooks/useUniversalDocument'

const SUPPORTED_BADGES = ['PDF', 'PNG', 'JPG', 'DOCX', 'TXT', 'CSV', 'XLSX']

export default function UniversalDocumentsPage() {
  const uploadRef = useRef<HTMLDivElement>(null)
  const {
    file,
    previewUrl,
    result,
    stage,
    error,
    progress,
    processing,
    tab,
    setTab,
    history,
    historyLoading,
    selectFile,
    runUpload,
    refreshHistory,
    openHistoryItem,
  } = useUniversalDocument()

  const showResults = stage === 'done' && result
  const showWorkflow = processing
  const showDemo = !file && !showResults && !showWorkflow && tab === 'analyze'

  return (
    <div className="udi-page">
      <header className="udi-hero">
        <div className="udi-hero-copy">
          <p className="udi-eyebrow">Financial &amp; Universal Document Intelligence</p>
          <h1>Universal Document Intelligence</h1>
          <p className="udi-hero-lead">
            Extract structured insights from banking documents, financial statements, vouchers,
            audit reports, handwritten notes, mobile captures, and more.
          </p>
          <div className="udi-badges" aria-label="Supported file types">
            {SUPPORTED_BADGES.map((item) => (
              <span key={item} className="udi-badge">
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="udi-hero-panel" ref={uploadRef}>
          <UniversalUploader
            disabled={processing}
            selectedFile={file}
            onFileSelected={selectFile}
            onUpload={() => void runUpload()}
            progress={progress}
            error={stage === 'error' ? error : null}
          />
        </div>
      </header>

      <div className="udi-tabs" role="tablist" aria-label="Universal workspace">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'analyze'}
          className={`udi-tab${tab === 'analyze' ? ' active' : ''}`}
          onClick={() => setTab('analyze')}
        >
          Analyze
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          className={`udi-tab${tab === 'history' ? ' active' : ''}`}
          onClick={() => {
            setTab('history')
            void refreshHistory()
          }}
        >
          Recent Extractions
        </button>
      </div>

      {tab === 'history' ? (
        <UniversalHistoryPanel
          items={history}
          loading={historyLoading}
          activeId={result?.id}
          onOpen={(id) => void openHistoryItem(id)}
          onRefresh={() => void refreshHistory()}
        />
      ) : null}

      {tab === 'analyze' ? (
        <>
          {showDemo ? (
            <UniversalDemoCards
              onFocusUpload={() => uploadRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            />
          ) : null}

          {showWorkflow && file ? (
            <UniversalProcessingWorkflow stage={stage} fileName={file.name} />
          ) : null}

          {(file || showResults) && !showWorkflow ? (
            <div className="udi-workspace">
              <UniversalDocumentPreview
                file={file}
                previewUrl={previewUrl}
                documentName={result?.document_name}
                fileExtension={result?.file_extension}
                rawText={result?.cleaned_text || result?.raw_text}
              />

              <div className="udi-results">
                {showResults && result ? (
                  <>
                    <UniversalSummaryCards result={result} />
                    {result.script ? (
                      <div className="udi-script-inline">
                        <span
                          className={`udi-script-badge udi-script-${result.script.script_type.toLowerCase()}`}
                        >
                          {result.script.script_type}
                          <em>{Math.round(result.script.confidence)}%</em>
                        </span>
                        <span className="udi-script-note">
                          Script detection for printed, handwritten, and mixed documents.
                        </span>
                      </div>
                    ) : null}
                    {result.quality ? (
                      <UniversalQualityCard quality={result.quality} script={result.script} />
                    ) : null}
                    {result.key_highlights?.length ? (
                      <UniversalKeyHighlights highlights={result.key_highlights} />
                    ) : null}
                    <UniversalAiInsights result={result} />
                    <UniversalCleanedText
                      rawText={result.raw_text}
                      cleanedText={result.cleaned_text}
                    />
                    <UniversalEntitiesPanel entities={result.entities || []} />
                    <UniversalDynamicDataTable
                      tableData={result.table_data}
                      documentName={result.document_name}
                    />
                    <UniversalExportBar result={result} />
                    <UniversalRawExtractionAccordion
                      structuredData={result.structured_data}
                      rawText={result.raw_text}
                    />
                  </>
                ) : (
                  <div className="udi-results-placeholder">
                    <h3>Insights appear here</h3>
                    <p>
                      Upload a handwritten note, scanned passbook, or voucher to see quality
                      scoring, cleaned text, entities, and dynamic tables.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
