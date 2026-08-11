import React, { useState, useEffect } from 'react';
import { ChevronRight, BookOpen, CheckCircle, Circle, WifiOff, CheckCircle2 } from 'lucide-react';

export default function App() {
  // Helper to remove duplicate opening <b> header from hebrew_body
  const cleanHebrewBody = (body) => {
    if (!body) return '';
    return body.replace(/^\s*<b[^>]*>[\s\S]*?<\/b>\s*[:.]?\s*/i, '');
  };

  const [structure, setStructure] = useState([]);
  const [appLoading, setAppLoading] = useState(true);
  const [selectedSeder, setSelectedSeder] = useState(null);
  const [selectedTractate, setSelectedTractate] = useState(null);
  
  const [viewMode, setViewMode] = useState('sedarim'); // 'sedarim' | 'tractates' | 'chapters' | 'reader'
  const [chapter, setChapter] = useState(1);
  const [mishna, setMishna] = useState(1);
  
  const [mishnaData, setMishnaData] = useState(null);

  const [offlineStatus, setOfflineStatus] = useState('idle'); // 'idle' | 'caching' | 'ready'
  const [cacheProgress, setCacheProgress] = useState(0);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

// Background Pre-fetch All Tractates for Offline Use
  useEffect(() => {
    if (structure && Array.isArray(structure) && structure.length > 0 && navigator.onLine) {
      const allTractates = structure.flatMap(s => s.tractates || []);
      if (allTractates.length === 0) return;

      setOfflineStatus('caching');
      let completedCount = 0;

      const fetchTractateData = async () => {
        for (const tr of allTractates) {
          try {
            await fetch(`/api/mishna/${tr.id}/1/1`);
          } catch (e) {}
          completedCount++;
          const progress = Math.min(100, Math.round((completedCount / allTractates.length) * 100));
          setCacheProgress(progress);
        }
        setOfflineStatus('ready');
      };

      fetchTractateData();
    }
  }, [structure]);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/structure')
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data) ? data : (data.sedarim || data.data || []);
        setStructure(list);
        setTimeout(() => setAppLoading(false), 1800);
      })
      .catch(err => {
        console.error('Error fetching structure:', err);
        setAppLoading(false);
      });
  }, []);

  // Fetch Mishna data when reading
  useEffect(() => {
    if (selectedTractate && viewMode === 'reader') {
      setLoading(true);
      fetch(`/api/mishna/${selectedTractate.id}/${chapter}/${mishna}`)
        .then(res => res.json())
        .then(data => {
          setMishnaData(data);
          setLoading(false);
        })
        .catch(err => {
          console.error('Error fetching mishna:', err);
          setLoading(false);
        });
    }
  }, [selectedTractate, chapter, mishna, viewMode]);

  // Helper: Find next tractate or return to Sedarim home
  const advanceToNextTractateOrSeder = () => {
    if (!selectedSeder || !selectedTractate) return;

    const currentTractates = selectedSeder.tractates || [];
    const currentTrIndex = currentTractates.findIndex(tr => tr.id === selectedTractate.id);

    // Case 1: More tractates exist in this Seder -> Go to Chapter Chooser for next tractate
    if (currentTrIndex >= 0 && currentTrIndex < currentTractates.length - 1) {
      const nextTractate = currentTractates[currentTrIndex + 1];
      setSelectedTractate(nextTractate);
      setChapter(1);
      setMishna(1);
      setViewMode('chapters');
    } 
    // Case 2: Completed last tractate of this Seder -> Return to Sedarim/Shas home
    else {
      setSelectedSeder(null);
      setSelectedTractate(null);
      setViewMode('sedarim');
    }
  };

  // Stepper Handlers: Auto-advances chapters and tractates!
  const handleNextMishna = () => {
    if (!mishnaData) return;
    
    const commentsCount = mishnaData.comments?.length || 0;
    
    // If current Mishna is empty / end of chapter reached
    if (!mishnaData.baseMishnaHebrew && commentsCount === 0) {
      if (chapter < (selectedTractate?.chapters || 1)) {
        setChapter(prev => prev + 1);
        setMishna(1);
      } else {
        // End of final chapter in tractate reached!
        advanceToNextTractateOrSeder();
      }
      return;
    }
    
    // Normal step increment
    setMishna(prev => prev + 1);
  };

  // Smart Prev Handler: Jumps back across chapters
  const handlePrevMishna = () => {
    if (mishna > 1) {
      setMishna(prev => prev - 1);
    } else if (chapter > 1) {
      const prevChCount = mishnaData?.prevChapterMishnaCount || 1;
      setChapter(prev => prev - 1);
      setMishna(prevChCount);
    }
  };

  // Auto-detect when Mishna exceeds chapter bounds
  useEffect(() => {
    const commentsCount = mishnaData?.comments?.length || 0;
    if (mishnaData && !mishnaData.baseMishnaHebrew && commentsCount === 0 && mishna > 1) {
      if (chapter < (selectedTractate?.chapters || 1)) {
        setChapter(prev => prev + 1);
        setMishna(1);
      } else {
        // End of tractate reached
        advanceToNextTractateOrSeder();
      }
    }
  }, [mishnaData, mishna, chapter, selectedTractate]);

  const toggleReview = (reviewNum) => {
    if (!selectedTractate) return;
    
    fetch('/api/progress/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tractate: selectedTractate.id,
        chapter,
        mishna,
        review_number: reviewNum
      })
    })
      .then(res => res.json())
      .then(res => {
        if (res.success) {
          setMishnaData(prev => ({
            ...prev,
            reviews: {
              ...(prev?.reviews || {}),
              [reviewNum]: res.status === 'completed' ? res.dateFormatted : null
            }
          }));
        }
      });
  };

  // Breadcrumb Navigation
  const goToShas = () => {
    setSelectedSeder(null);
    setSelectedTractate(null);
    setViewMode('sedarim');
  };

  const goToSeder = () => {
    setSelectedTractate(null);
    setViewMode('tractates');
  };

  const goToTractateChapters = () => {
    setViewMode('chapters');
  };

  if (appLoading) {
    return (
      <div className="splash-screen">
        <div className="splash-content">
          <div className="splash-icon-wrapper">
            <BookOpen size={48} color="#d97706" />
          </div>
          <h1 className="splash-title-hebrew">ברטנורא</h1>
          <h2 className="splash-title-english">Bartenura on the Mishna</h2>
          <p className="splash-subtitle">Hebrew & English Commentary</p>
          <div className="splash-loader-bar">
            <div className="splash-loader-progress"></div>
          </div>
          <span className="splash-footer">Texts & Translation powered by Sefaria</span>
        </div>
      </div>
    );
  }

  return (
    <div className="mobile-container">
      {/* Header with Interactive Breadcrumbs (Pinned to top) */}
      <header className="app-header">
        <div className="breadcrumbs">
          <span className="breadcrumb-item" onClick={goToShas}>Shas</span>
          
          {selectedSeder && (
            <>
              <ChevronRight size={14} />
              <span className="breadcrumb-item" onClick={goToSeder}>
                {selectedSeder.nameEn}
              </span>
            </>
          )}

          {selectedTractate && (
            <>
              <ChevronRight size={14} />
              <span 
                className={viewMode === 'chapters' ? 'breadcrumb-active' : 'breadcrumb-item'}
                onClick={goToTractateChapters}
              >
                {selectedTractate.nameEn}
              </span>
            </>
          )}

          {viewMode === 'reader' && (
            <>
              <ChevronRight size={14} />
              <span className="breadcrumb-active">
                Ch {chapter}:{mishna}
              </span>
            </>
          )}
        
          {/* Offline Status Pill */}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem' }}>
            {!isOnline ? (
              <span style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <WifiOff size={13} /> Offline Mode
              </span>
            ) : offlineStatus === 'caching' ? (
              <span style={{ color: '#38bdf8' }}>
                Caching: {cacheProgress}%
              </span>
            ) : offlineStatus === 'ready' ? (
              <span style={{ color: '#4ade80', display: 'flex', alignItems: 'center', gap: '3px' }}>
                <CheckCircle2 size={13} /> Offline Ready
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <main className="main-content">
        
        {/* VIEW 1: 6 Sedarim Screen */}
        {viewMode === 'sedarim' && (
          <div>
            <h2 style={{ fontSize: '1.15rem', color: '#1e293b', marginBottom: '12px' }}>Six Sedarim</h2>
            <div className="sedarim-grid">
              {(Array.isArray(structure) ? structure : []).map(seder => (
                <div 
                  key={seder.id} 
                  className="seder-card"
                  onClick={() => {
                    setSelectedSeder(seder);
                    setViewMode('tractates');
                  }}
                >
                  <div className="seder-hebrew">{seder.nameHeb}</div>
                  <div className="seder-english">{seder.nameEn}</div>
                  <div className="seder-count">{(seder.tractates || []).length} Tractates</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VIEW 2: Tractate Selection Screen */}
        {viewMode === 'tractates' && selectedSeder && (
          <div>
            <h2 style={{ fontSize: '1.1rem', color: '#1e293b', marginBottom: '12px' }}>
              Seder {selectedSeder.nameEn} ({selectedSeder.nameHeb})
            </h2>
            <div className="tractate-list">
              {(selectedSeder.tractates || []).map(tr => (
                <div 
                  key={tr.id} 
                  className="tractate-item"
                  onClick={() => {
                    setSelectedTractate(tr);
                    setViewMode('chapters');
                  }}
                >
                  <div>
                    <strong style={{ fontSize: '1rem', color: '#0f172a' }}>{tr.nameEn}</strong>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{tr.chapters} Chapters</div>
                  </div>
                  <span style={{ fontSize: '1.2rem', color: '#d97706', fontWeight: 'bold' }}>{tr.nameHeb}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VIEW 3: Chapter Chooser Screen */}
        {viewMode === 'chapters' && selectedTractate && (
          <div>
            <h2 style={{ fontSize: '1.1rem', color: '#1e293b', marginBottom: '4px' }}>
              {selectedTractate.nameEn} ({selectedTractate.nameHeb})
            </h2>
            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '14px' }}>
              Select a chapter to begin:
            </p>
            <div className="chapter-grid">
              {Array.from({ length: selectedTractate.chapters || 1 }, (_, i) => i + 1).map(chNum => (
                <div 
                  key={chNum} 
                  className="chapter-btn"
                  onClick={() => {
                    setChapter(chNum);
                    setMishna(1);
                    setViewMode('reader');
                  }}
                >
                  Ch {chNum}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* VIEW 4: Reader Screen */}
        {viewMode === 'reader' && selectedTractate && (
          <div>
            {/* Sticky Navigation Stepper Bar */}
            <div className="sticky-nav-bar">
              <span style={{ fontWeight: 'bold', color: '#1e293b', fontSize: '1.05rem' }}>
                Chapter {chapter}, Mishna {mishna}
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  disabled={chapter === 1 && mishna === 1} 
                  onClick={handlePrevMishna}
                  style={{ 
                    padding: '6px 12px', 
                    borderRadius: '6px', 
                    border: '1px solid #cbd5e1', 
                    background: (chapter === 1 && mishna === 1) ? '#f1f5f9' : '#fff',
                    color: (chapter === 1 && mishna === 1) ? '#94a3b8' : '#0f172a',
                    fontSize: '0.85rem',
                    cursor: (chapter === 1 && mishna === 1) ? 'not-allowed' : 'pointer'
                  }}
                >
                  ◄ Prev
                </button>
                <button 
                  onClick={handleNextMishna}
                  style={{ 
                    padding: '6px 12px', 
                    borderRadius: '6px', 
                    border: '1px solid #cbd5e1', 
                    background: '#fff',
                    color: '#0f172a',
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  Next ►
                </button>
              </div>
            </div>

{loading ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>Loading Mishna...</div>
            ) : mishnaData ? (
              <>
                {mishnaData.baseMishnaHebrew && (
                  <div className="pinned-mishna-card">
                    <div className="pinned-mishna-title">Mishna Text</div>
                    <div>{mishnaData.baseMishnaHebrew}</div>
                  </div>
                )}

                <div className="chazarah-bar">
                  {[1, 2, 3, 4].map(num => {
                    const isDone = Boolean(mishnaData.reviews && mishnaData.reviews[num]);
                    return (
                      <div 
                        key={num} 
                        className={`chazarah-btn ${isDone ? 'active' : ''}`}
                        onClick={() => toggleReview(num)}
                      >
                        {isDone ? <CheckCircle size={14} /> : <Circle size={14} />}
                        <span>Pass {num}</span>
                        <span style={{ fontSize: '0.65rem', opacity: 0.8 }}>
                          {isDone ? mishnaData.reviews[num] : '+ Add'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <h3 style={{ fontSize: '0.82rem', color: '#64748b', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Bartenura Commentary ({(mishnaData.comments || []).length})
                </h3>

                {(mishnaData.comments || []).map(c => (
                  <div key={c.id} className="comment-card-2col">
                    <div className="col-english">
                      {c.english_dh && <strong>{c.english_dh} </strong>}
                      <span>{c.english_body || '(No English translation available)'}</span>
                    </div>

                    <div className="col-hebrew">
                      {c.hebrew_dh && <strong>{c.hebrew_dh} - </strong>}
                      <div 
                        style={{ display: 'inline' }}
                        dangerouslySetInnerHTML={{ __html: cleanHebrewBody(c.hebrew_body) }} 
                      />
                    </div>
                  </div>
                ))}
              </>
            ) : null}

              <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                Loading Next Tractate...
              </div>
            )}
          </div>
        )}

      </main>
    </div>
  );
}
