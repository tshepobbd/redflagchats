import React, { useState, useEffect, useCallback } from 'react';
import { queryUserJobs } from '../services/firestoreService';
import { auth } from '../config/firebase';
import { onAuthStateChanged } from 'firebase/auth';

function Jobs() {
  const [user, setUser] = useState(null);
  const [allJobs, setAllJobs] = useState([]); // All loaded jobs
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [lastDoc, setLastDoc] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [expandedJobId, setExpandedJobId] = useState(null);
  const [imageModal, setImageModal] = useState({ isOpen: false, images: [], currentIndex: 0 });
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const limit = 10;
  const jobsPerPage = 10; // Jobs to show per page

  // Calculate pagination
  const totalPages = Math.ceil(allJobs.length / jobsPerPage);
  const startIndex = (currentPage - 1) * jobsPerPage;
  const endIndex = startIndex + jobsPerPage;
  const jobs = allJobs.slice(startIndex, endIndex); // Current page jobs

  // Listen for Firebase auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userData = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        };
        setUser(userData);
      } else {
        setUser(null);
      }
    });

    return () => unsubscribe();
  }, []);

  // Load jobs when user is available
  useEffect(() => {
    if (user) {
      loadJobs();
    }
  }, [user]);

  const loadJobs = async (loadMore = false) => {
    if (!user) return;

    if (loadMore) {
      setIsLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const lastDocument = loadMore && lastDoc ? lastDoc : null;
      const response = await queryUserJobs(user.uid, limit, lastDocument);

      if (loadMore) {
        setAllJobs((prevJobs) => [...prevJobs, ...response.jobs]);
      } else {
        setAllJobs(response.jobs);
        setCurrentPage(1);
      }

      // Debug: Log job data to see image URLs
      if (response.jobs.length > 0) {
        console.log('[JOBS] Sample job data:', response.jobs[0]);
        console.log('[JOBS] Image URLs:', response.jobs[0].image_urls);
        console.log('[JOBS] Image keys:', response.jobs[0].image_keys);
      }

      setHasMore(response.hasMore);
      setLastDoc(response.lastDoc);
      
      return response.jobs.length;
    } catch (err) {
      console.error('[JOBS] Error loading jobs:', err);
      setError(err.message || 'Failed to load jobs');
      return 0;
    } finally {
      setLoading(false);
      setIsLoadingMore(false);
    }
  };

  const loadMoreJobs = async () => {
    if (!isLoadingMore && hasMore && user) {
      await loadJobs(true);
    }
  };

  // Handle page navigation
  const handlePageChange = (newPage) => {
    if (newPage < 1) return;
    
    // Check if page is valid with current loaded jobs
    const currentTotalPages = Math.ceil(allJobs.length / jobsPerPage);
    if (newPage > currentTotalPages && !hasMore) {
      // Can't go to that page, no more jobs available
      return;
    }
    
    // If user is trying to go to a page that requires more data, load it first
    const requiredJobs = newPage * jobsPerPage;
    if (requiredJobs > allJobs.length && hasMore && !isLoadingMore) {
      // Start loading more jobs
      loadMoreJobs();
      // Set the page anyway - it will update once jobs are loaded
      // The jobs slice will automatically update when allJobs updates
    }
    
    setCurrentPage(newPage);
    
    // Scroll to top when page changes
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Update page if we were trying to go beyond available pages
  useEffect(() => {
    const currentTotalPages = Math.ceil(allJobs.length / jobsPerPage);
    if (currentPage > currentTotalPages && currentTotalPages > 0) {
      // Adjust to last available page
      setCurrentPage(currentTotalPages);
    }
  }, [allJobs.length, currentPage, jobsPerPage]);

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  // Fix old CloudFront URLs that might have the wrong domain
  const fixImageUrl = (url) => {
    if (!url) return url;
    // If URL contains the old placeholder domain, replace it
    if (url.includes('d1234567890.cloudfront.net')) {
      return url.replace('d1234567890.cloudfront.net', 'd1ez1wolac9uyj.cloudfront.net');
    }
    return url;
  };

  // Open image modal
  const openImageModal = (images, startIndex = 0) => {
    setImageModal({
      isOpen: true,
      images: images,
      currentIndex: startIndex,
    });
  };

  // Close image modal
  const closeImageModal = () => {
    setImageModal({ isOpen: false, images: [], currentIndex: 0 });
  };

  // Navigate to next/previous image in modal
  const navigateImage = useCallback((direction) => {
    setImageModal((prev) => {
      const { images, currentIndex } = prev;
      if (direction === 'next') {
        return {
          ...prev,
          currentIndex: (currentIndex + 1) % images.length,
        };
      } else {
        return {
          ...prev,
          currentIndex: (currentIndex - 1 + images.length) % images.length,
        };
      }
    });
  }, []);

  // Handle keyboard navigation
  useEffect(() => {
    if (!imageModal.isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeImageModal();
      } else if (e.key === 'ArrowLeft') {
        navigateImage('prev');
      } else if (e.key === 'ArrowRight') {
        navigateImage('next');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [imageModal.isOpen, navigateImage, closeImageModal]);

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'processing':
        return 'bg-blue-100 text-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center">
          <p className="text-gray-600">Please sign in to view your jobs</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 sm:p-6">
      <h1 className="text-xl sm:text-2xl font-bold mb-6">My Jobs</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-sm text-red-800">{error}</p>
          <button
            onClick={() => loadJobs()}
            className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
          >
            Try again
          </button>
        </div>
      )}

      {loading && allJobs.length === 0 ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mb-4"></div>
          <p className="text-gray-600">Loading jobs...</p>
        </div>
      ) : allJobs.length === 0 ? (
        <div className="text-center py-12">
          <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p className="text-gray-600">No jobs found</p>
          <p className="text-sm text-gray-500 mt-2">Upload images to analyze red flags</p>
        </div>
      ) : (
        <>
          <div className="space-y-4 mb-6">
            {jobs.map((job) => {
              const isExpanded = expandedJobId === job.job_id;
              return (
              <div
                key={job.job_id}
                className="border border-gray-200 rounded-lg p-4 sm:p-6 bg-white shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 
                        className="text-lg font-semibold text-gray-800 cursor-pointer hover:text-blue-600 transition-colors flex items-center gap-2"
                        onClick={() => setExpandedJobId(isExpanded ? null : job.job_id)}
                      >
                        <span>Job #{job.job_id.substring(0, 8)}</span>
                        <span className="text-sm text-gray-400">{isExpanded ? '▼' : '▶'}</span>
                      </h3>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-semibold ${getStatusColor(job.status)}`}
                      >
                        {job.status || 'Unknown'}
                      </span>
                    </div>

                    <div className="text-sm text-gray-600 space-y-1 mb-3">
                      <p>
                        <span className="font-medium">Created:</span> {formatDate(job.created_at)}
                      </p>
                      {job.completed_at && (
                        <p>
                          <span className="font-medium">Completed:</span> {formatDate(job.completed_at)}
                        </p>
                      )}
                      <p>
                        <span className="font-medium">Images:</span> {job.image_count || 0}
                      </p>
                    </div>

                    {/* Image Preview */}
                    {(() => {
                      // Handle both image_urls array and image_keys (fallback)
                      const imageUrls = job.image_urls || [];
                      const hasImages = imageUrls.length > 0 || (job.image_keys && job.image_keys.length > 0);
                      
                      if (!hasImages) {
                        return null;
                      }

                      // If we have image_urls, use them (fix old URLs if needed); otherwise try to construct from image_keys
                      const displayUrls = imageUrls.length > 0 
                        ? imageUrls.map(fixImageUrl)
                        : (job.image_keys || []).map(key => {
                            // Fallback: construct CloudFront URL from S3 key
                            // Use the correct CloudFront domain
                            return `https://d1ez1wolac9uyj.cloudfront.net/${key}`;
                          });

                      return (
                        <div className="mb-3">
                          <p className="text-xs font-semibold text-gray-600 mb-2">Images:</p>
                          <div className="flex gap-2 flex-wrap">
                            {displayUrls.slice(0, 3).map((url, idx) => (
                              <img
                                key={idx}
                                src={url}
                                alt={`Job image ${idx + 1}`}
                                className="w-16 h-16 sm:w-20 sm:h-20 object-cover rounded border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openImageModal(displayUrls, idx);
                                }}
                                onError={(e) => {
                                  console.error(`[JOBS] Failed to load image ${idx + 1}:`, url);
                                  e.target.style.display = 'none';
                                }}
                              />
                            ))}
                            {displayUrls.length > 3 && (
                              <div className="w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center bg-gray-100 rounded border border-gray-200 text-xs text-gray-600">
                                +{displayUrls.length - 3}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Red Flags Summary */}
                    {job.status === 'completed' && job.result && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <p className="text-xs font-semibold text-gray-600 mb-1">Results:</p>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-red-600">
                            {job.result.totalFlags || job.result.flags?.length || 0} Red Flags
                          </span>
                          {job.result.severity && (
                            <span className="text-xs text-gray-600">
                              ({job.result.severity} severity)
                            </span>
                          )}
                          <span className="text-xs text-blue-600 ml-auto">
                            {isExpanded ? 'Click job title to collapse' : 'Click job title to expand'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Error Message */}
                    {job.status === 'failed' && job.error && (
                      <div className="mt-3 pt-3 border-t border-red-200">
                        <p className="text-xs text-red-600">
                          <span className="font-semibold">Error:</span> {job.error}
                        </p>
                      </div>
                    )}

                    {/* Expanded Job Details */}
                    {isExpanded && job.status === 'completed' && job.result && job.result.flags && (
                      <div className="mt-4 pt-4 border-t border-gray-300">
                        <h4 className="text-sm font-semibold text-gray-700 mb-3">Red Flags Details:</h4>
                        <div className="space-y-3">
                          {job.result.flags.map((flag, idx) => (
                            <div key={idx} className="border border-red-200 rounded-lg p-3 bg-red-50">
                              <div className="flex items-start justify-between mb-2">
                                <div className="flex-1">
                                  <span className="inline-block px-2 py-1 bg-red-100 text-red-800 text-xs font-semibold rounded mb-2">
                                    {flag.type || 'Red Flag'}
                                  </span>
                                  <h5 className="text-sm font-semibold text-gray-800 mb-1">{flag.title}</h5>
                                </div>
                              </div>
                              <p className="text-xs text-gray-700 mb-2">{flag.description}</p>
                              
                              {flag.examples && flag.examples.length > 0 && (
                                <div className="mb-2">
                                  <p className="text-xs font-semibold text-gray-600 mb-1">Examples:</p>
                                  <ul className="list-disc list-inside text-xs text-gray-600 space-y-0.5">
                                    {flag.examples.map((example, exIdx) => (
                                      <li key={exIdx} className="italic">"{example}"</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              
                              {flag.psychology && (
                                <div className="mt-2 pt-2 border-t border-red-200">
                                  <p className="text-xs font-semibold text-gray-600 mb-1">Psychology:</p>
                                  <p className="text-xs text-gray-700 leading-relaxed">{flag.psychology}</p>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* All Images (when expanded) */}
                    {isExpanded && (() => {
                      const imageUrls = job.image_urls || [];
                      const hasImages = imageUrls.length > 0 || (job.image_keys && job.image_keys.length > 0);
                      
                      if (!hasImages) {
                        return null;
                      }

                      const displayUrls = imageUrls.length > 0 
                        ? imageUrls.map(fixImageUrl)
                        : (job.image_keys || []).map(key => `https://d1ez1wolac9uyj.cloudfront.net/${key}`);

                      return (
                        <div className="mt-4 pt-4 border-t border-gray-300">
                          <h4 className="text-sm font-semibold text-gray-700 mb-3">All Images ({displayUrls.length}):</h4>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {displayUrls.map((url, idx) => (
                              <img
                                key={idx}
                                src={url}
                                alt={`Job image ${idx + 1}`}
                                className="w-full h-24 sm:h-32 object-cover rounded border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openImageModal(displayUrls, idx);
                                }}
                                onError={(e) => {
                                  console.error(`[JOBS] Failed to load expanded image ${idx + 1}:`, url);
                                  e.target.style.display = 'none';
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            )})}
          </div>

          {/* Pagination Controls */}
          {allJobs.length > 0 && (
            <div className="mt-6 flex flex-col items-center gap-4">
              {/* Page Info */}
              <div className="text-sm text-gray-600">
                Showing {startIndex + 1} to {Math.min(endIndex, allJobs.length)} of {allJobs.length} {hasMore && '+'} jobs
              </div>

              {/* Pagination Buttons */}
              <div className="flex items-center gap-2 flex-wrap justify-center">
                {/* Previous Button */}
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1 || loading}
                  className="px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Previous
                </button>

                {/* Page Numbers */}
                <div className="flex items-center gap-1">
                  {(() => {
                    const pages = [];
                    const maxVisiblePages = 5;
                    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
                    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

                    // Adjust start if we're near the end
                    if (endPage - startPage < maxVisiblePages - 1) {
                      startPage = Math.max(1, endPage - maxVisiblePages + 1);
                    }

                    // First page and ellipsis
                    if (startPage > 1) {
                      pages.push(
                        <button
                          key={1}
                          onClick={() => handlePageChange(1)}
                          className="px-3 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                          1
                        </button>
                      );
                      if (startPage > 2) {
                        pages.push(
                          <span key="ellipsis1" className="px-2 text-gray-400">
                            ...
                          </span>
                        );
                      }
                    }

                    // Page number buttons
                    for (let i = startPage; i <= endPage; i++) {
                      pages.push(
                        <button
                          key={i}
                          onClick={() => handlePageChange(i)}
                          className={`px-3 py-2 rounded-lg transition-colors ${
                            i === currentPage
                              ? 'bg-blue-600 text-white font-semibold'
                              : 'bg-white border border-gray-300 hover:bg-gray-50'
                          }`}
                        >
                          {i}
                        </button>
                      );
                    }

                    // Last page and ellipsis
                    if (endPage < totalPages) {
                      if (endPage < totalPages - 1) {
                        pages.push(
                          <span key="ellipsis2" className="px-2 text-gray-400">
                            ...
                          </span>
                        );
                      }
                      pages.push(
                        <button
                          key={totalPages}
                          onClick={() => handlePageChange(totalPages)}
                          className="px-3 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                          {totalPages}
                        </button>
                      );
                    }

                    return pages;
                  })()}
                </div>

                {/* Next Button */}
                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages || loading}
                  className="px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  Next
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>

              {/* Load More Indicator */}
              {isLoadingMore && (
                <div className="text-sm text-gray-500 flex items-center gap-2">
                  <span className="inline-block animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></span>
                  Loading more jobs...
                </div>
              )}

              {/* Load More Button (for manual loading if needed) */}
              {hasMore && !isLoadingMore && (
                <button
                  onClick={loadMoreJobs}
                  className="text-sm text-blue-600 hover:text-blue-800 underline"
                >
                  Load more jobs
                </button>
              )}

              {!hasMore && allJobs.length > 0 && (
                <div className="text-sm text-gray-500">
                  All jobs loaded
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Image Modal - Fullscreen View */}
      {imageModal.isOpen && imageModal.images.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black bg-opacity-90 flex items-center justify-center p-4"
          onClick={closeImageModal}
        >
          {/* Close Button */}
          <button
            onClick={closeImageModal}
            className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors z-10"
            aria-label="Close"
          >
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* Previous Button */}
          {imageModal.images.length > 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigateImage('prev');
              }}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white hover:text-gray-300 transition-colors z-10 bg-black bg-opacity-50 rounded-full p-2"
              aria-label="Previous image"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}

          {/* Image Container */}
          <div
            className="max-w-7xl max-h-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={imageModal.images[imageModal.currentIndex]}
              alt={`Image ${imageModal.currentIndex + 1} of ${imageModal.images.length}`}
              className="max-w-full max-h-[90vh] object-contain rounded-lg"
              onError={(e) => {
                console.error(`[JOBS] Failed to load modal image:`, imageModal.images[imageModal.currentIndex]);
                e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="300"%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dy=".3em" fill="white"%3EFailed to load image%3C/text%3E%3C/svg%3E';
              }}
            />
          </div>

          {/* Next Button */}
          {imageModal.images.length > 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigateImage('next');
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-white hover:text-gray-300 transition-colors z-10 bg-black bg-opacity-50 rounded-full p-2"
              aria-label="Next image"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}

          {/* Image Counter */}
          {imageModal.images.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white bg-black bg-opacity-50 rounded-full px-4 py-2 text-sm">
              {imageModal.currentIndex + 1} / {imageModal.images.length}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default Jobs;

