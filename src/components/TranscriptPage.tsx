import React, { useState } from "react";
import {
  ArrowLeft,
  User,
  MessageSquare,
  Phone,
  Clock,
  Sparkles,
  FileText,
  Play,
  Pause,
  Volume2,
  Loader2,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CallLog } from "../types";
import { useAppSelector } from "../store/hooks";

interface TranscriptPageProps {
  call: CallLog;
  onBack: () => void;
}

export default function TranscriptPage({ call, onBack }: TranscriptPageProps) {
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [generatedSummary, setGeneratedSummary] = useState<string>("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioRef, setAudioRef] = useState<HTMLAudioElement | null>(null);
  const { callData } = useAppSelector((state) => state.callData);

  // Find the original call data to get the recording URL
  const originalCallData = callData.find(
    (apiCall) => apiCall.session_id === call.session_id
  );
  // Note: Recording URL not available in new API structure
  const recordingUrl = null;

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDate = (timestamp: string) => {
    return new Date(timestamp).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatMarkdown = (text: string) => {
    return text
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em>$1</em>")
      .replace(/\n/g, "<br>");
  };

  const goBack = () => {
    onBack();
  };

  const generateSummary = async () => {
    setShowSummaryModal(true);
    setSummaryLoading(true);
    setSummaryError(null);
    setGeneratedSummary(""); // Clear previous summary

    try {
      // Prepare the transcript data for the API
      const transcriptData = {
        session_id: call.session_id,
        phone_number: call.phone_number,
        duration: call.duration,
        start_time: call.start_time,
        end_time: call.end_time,
        transcript: call.transcript.map((msg) => ({
          role: msg.role,
          content: msg.content,
          timestamp: msg.timestamp,
        })),
      };

      const prompt = `Please analyze this real estate call transcript and provide a comprehensive summary in the following format:

# Call Summary Report

## Call Overview
- **Date & Time:** ${formatDate(call.start_time)} at ${formatTime(
        call.start_time
      )}
- **Phone Number:** ${call.phone_number}
- **Call Duration:** ${formatDuration(call.duration)}
- **Customer Intent:** [What was the customer looking for?]
- **Customer Sentiment:** [Positive/Neutral/Negative and why]

## Key Discussion Points
[List the main topics discussed in bullet points]

## Agent Performance
- **Professionalism:** [Rate and comment]
- **Information Provided:** [What information was shared]
- **Customer Service Quality:** [Assessment]

## Outcomes & Next Steps
- **Immediate Actions:** [Any appointments scheduled, information promised, etc.]
- **Follow-up Required:** [What needs to be done next]
- **Lead Quality:** [Hot/Warm/Cold lead assessment]

## Recommendations
[Suggestions for improvement or follow-up actions]

---

Please ensure the summary is professional, detailed, and actionable for real estate business purposes.

Transcript:
${call.transcript
  .map((msg) => `${msg.role === "user" ? "Customer" : "Agent"}: ${msg.content}`)
  .join("\n")}`;

      const response = await fetch(
        "https://api.example.com/api/gemini-summary",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ prompt }),
        }
      );

      if (!response.ok) {
        throw new Error(
          `Failed to generate summary: ${response.status} ${response.statusText}`
        );
      }

      let summaryResponse = await response.json();

      setGeneratedSummary(summaryResponse?.summary || summaryResponse);
    } catch (error) {
      console.error("Error generating summary:", error);
      setSummaryError(
        error instanceof Error ? error.message : "Failed to generate summary"
      );
    } finally {
      setSummaryLoading(false);
    }
  };

  const toggleAudio = () => {
    if (!audioRef || !recordingUrl) return;

    if (isPlaying) {
      audioRef.pause();
      setIsPlaying(false);
    } else {
      audioRef.play();
      setIsPlaying(true);
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
  };

  const handleAudioError = () => {
    setIsPlaying(false);
    console.error("Error playing audio recording");
  };

  return (
    <div className="bg-gray-50 min-h-full">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 mb-4 sm:mb-6">
        <div className="px-4 sm:px-6 py-3 sm:py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
            <div className="flex items-center space-x-2 sm:space-x-4 flex-1 min-w-0">
              <button
                onClick={goBack}
                className="flex items-center space-x-1 sm:space-x-2 px-2 sm:px-3 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors flex-shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="text-sm sm:text-base">Back</span>
              </button>
              <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <Phone className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-base sm:text-xl font-semibold text-gray-900 truncate">
                    {call.phone_number}
                  </h1>
                  <p className="text-xs sm:text-sm text-gray-500 break-words">
                    {formatDate(call.start_time)} •{" "}
                    {formatTime(call.start_time)} • Duration:{" "}
                    {formatDuration(call.duration)}
                  </p>
                </div>
              </div>
            </div>
            <button
              onClick={generateSummary}
              className="w-full sm:w-auto flex items-center justify-center space-x-2 px-3 sm:px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors text-sm sm:text-base whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate Summary</span>
            </button>
          </div>
        </div>
      </div>

      {/* Audio Player */}
      {recordingUrl && (
        <div className="px-4 sm:px-6 mb-4 sm:mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-3 sm:p-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-0">
              <div className="flex items-center space-x-2 sm:space-x-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-medium text-gray-900">Call Recording</h3>
                  <p className="text-xs sm:text-sm text-gray-600">
                    Listen to the original conversation
                  </p>
                </div>
              </div>
              <button
                onClick={toggleAudio}
                className="w-full sm:w-auto flex items-center justify-center space-x-2 px-3 sm:px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm sm:text-base"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Play Recording</span>
                  </>
                )}
              </button>
            </div>
            <audio
              ref={setAudioRef}
              src={recordingUrl}
              onEnded={handleAudioEnded}
              onError={handleAudioError}
              className="hidden"
            />
          </div>
        </div>
      )}
      {/* Transcript Content */}
      <div className="px-4 sm:px-6">
        <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-4 sm:p-6">
          <div className="space-y-4 sm:space-y-6">
            {call.transcript.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-full sm:max-w-3xl ${
                    message.role === "user"
                      ? "bg-gray-50 text-gray-900"
                      : "bg-gray-100 text-gray-900"
                  } rounded-lg p-3 sm:p-4 shadow-sm`}
                >
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <div
                      className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center flex-shrink-0 ${
                        message.role === "user" ? "bg-gray-200" : "bg-gray-300"
                      }`}
                    >
                      {message.role === "user" ? (
                        <User className="w-3 h-3" />
                      ) : (
                        <MessageSquare className="w-3 h-3" />
                      )}
                    </div>
                    <span className="text-xs sm:text-sm font-medium">
                      {message.role === "user" ? "Customer" : "Acmevoice"}
                    </span>
                    <span className="text-xs text-gray-500">
                      {formatTime(message.timestamp)}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base leading-relaxed text-gray-800 break-words">
                    {message.content}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Summary Modal */}
      {showSummaryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-2 sm:p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[95vh] sm:max-h-[90vh] flex flex-col m-2 sm:m-0">
            <div className="p-4 sm:p-6 border-b border-gray-200">
              <div className="flex items-center space-x-2 sm:space-x-3">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    summaryLoading ? "bg-blue-100" : "bg-gray-100"
                  }`}
                >
                  {summaryLoading ? (
                    <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
                  ) : (
                    <FileText className="w-6 h-6 text-gray-600" />
                  )}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                    {summaryLoading ? "Generating Summary..." : "Call Summary"}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-600">
                    {summaryLoading
                      ? "AI is analyzing the conversation"
                      : "AI-generated conversation analysis"}
                  </p>
                  {!summaryLoading && (
                    <p className="text-xs text-gray-500 mt-1 break-words">
                      {call.phone_number} • {formatTime(call.start_time)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6 overflow-auto flex-1 min-h-0">
              {summaryLoading && (
                <div className="flex items-center justify-center py-8 sm:py-12">
                  <div className="text-center space-y-3 sm:space-y-4 px-4">
                    <Loader2 className="w-6 h-6 sm:w-8 sm:h-8 text-blue-600 animate-spin mx-auto mb-3 sm:mb-4" />
                    <div>
                      <p className="text-base sm:text-lg font-medium text-gray-900 mb-2">
                        Generating AI Summary
                      </p>
                      <p className="text-sm sm:text-base text-gray-600 mb-2">
                        Analyzing conversation patterns and extracting key
                        insights...
                      </p>
                      <p className="text-xs sm:text-sm text-gray-500">
                        This may take a few moments
                      </p>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 max-w-xs mx-auto">
                      <div
                        className="bg-blue-600 h-2 rounded-full animate-pulse"
                        style={{ width: "60%" }}
                      ></div>
                    </div>
                  </div>
                </div>
              )}

              {summaryError && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <h4 className="text-red-800 font-medium mb-2">
                    Error Generating Summary
                  </h4>
                  <p className="text-red-600 text-sm">{summaryError}</p>
                  <button
                    onClick={generateSummary}
                    className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm"
                  >
                    Try Again
                  </button>
                </div>
              )}

              {generatedSummary && !summaryLoading && (
                <div className="prose prose-sm max-w-none prose-headings:text-gray-900 prose-p:text-gray-700 prose-strong:text-gray-900 prose-ul:text-gray-700 prose-ol:text-gray-700">
                  <ReactMarkdown
                    children={generatedSummary}
                    remarkPlugins={[remarkGfm]}
                    components={{
                      // Optional: make headings prettier
                      h1: ({ children }) => (
                        <h1 className="text-2xl font-bold mb-4">{children}</h1>
                      ),
                      h2: ({ children }) => (
                        <h2 className="text-xl font-semibold mt-4 mb-2">
                          {children}
                        </h2>
                      ),
                      li: ({ children }) => (
                        <li className="ml-4 list-disc">{children}</li>
                      ),
                      p: ({ children }) => <p className="mb-2">{children}</p>,
                    }}
                  />
                </div>
              )}

              {!summaryLoading && !summaryError && !generatedSummary && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <p className="text-gray-800 leading-relaxed">
                    {call.summary ||
                      'Click "Generate AI Summary" to create a detailed analysis of this conversation.'}
                  </p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-gray-200 flex justify-between flex-shrink-0">
              {!generatedSummary && !summaryLoading && (
                <button
                  onClick={generateSummary}
                  disabled={summaryLoading}
                  className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate AI Summary</span>
                </button>
              )}
              {generatedSummary && (
                <button
                  onClick={generateSummary}
                  disabled={summaryLoading}
                  className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Regenerate Summary</span>
                </button>
              )}
              <button
                onClick={() => setShowSummaryModal(false)}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
