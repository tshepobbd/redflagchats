import React, { useState } from 'react';
import { submitFeedback } from '../services/feedbackService';

const SOURCES = [
  { id: 'tiktok', label: 'TikTok', icon: '🎵' },
  { id: 'instagram', label: 'Instagram', icon: '📷' },
  { id: 'chrome-webstore', label: 'Chrome Webstore', icon: '🌐' },
  { id: 'twitter-x', label: 'Twitter/X', icon: '🐦' },
];

function FeedbackModal({ isOpen, onClose, userId, userEmail, userDisplayName }) {
  const [selectedSource, setSelectedSource] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!selectedSource) {
      setError('Please select where you heard from us');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const result = await submitFeedback(userId, selectedSource, userEmail, userDisplayName);
      
      if (result.success) {
        setSuccess(true);
        // Close modal after 2 seconds
        setTimeout(() => {
          onClose();
          setSuccess(false);
          setSelectedSource(null);
        }, 2000);
      }
    } catch (err) {
      console.error('[FEEDBACK] Error submitting feedback:', err);
      setError(err.message || 'Failed to submit feedback. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!isSubmitting && !success) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        {!success && (
          <button
            onClick={handleClose}
            disabled={isSubmitting}
            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
            aria-label="Close"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}

        {success ? (
          /* Success State */
          <div className="text-center py-4">
            <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-4">
              <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Thank You!</h2>
            <p className="text-gray-600 mb-1">
              You've received <span className="font-semibold text-green-600">10 free credits</span> for completing our feedback form!
            </p>
            <p className="text-sm text-gray-500">This window will close automatically...</p>
          </div>
        ) : (
          /* Feedback Form */
          <>
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Welcome! 🎉</h2>
              <p className="text-gray-600 mb-1">
                Help us improve by telling us where you heard about us.
              </p>
              <p className="text-sm text-green-600 font-semibold">
                Complete this form to receive <span className="font-bold">10 free credits</span>!
              </p>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            <div className="space-y-3 mb-6">
              {SOURCES.map((source) => (
                <button
                  key={source.id}
                  onClick={() => setSelectedSource(source.id)}
                  disabled={isSubmitting}
                  className={`w-full p-4 rounded-lg border-2 transition-all text-left ${
                    selectedSource === source.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{source.icon}</span>
                    <span className="font-semibold text-gray-800">{source.label}</span>
                    {selectedSource === source.id && (
                      <svg className="ml-auto w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <button
              onClick={handleSubmit}
              disabled={!selectedSource || isSubmitting}
              className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="inline-block animate-spin rounded-full h-4 w-4 border-b-2 border-white"></span>
                  Submitting...
                </span>
              ) : (
                'Submit & Get Free Credits'
              )}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default FeedbackModal;

