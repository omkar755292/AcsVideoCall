import React, { useEffect, useRef, useState } from 'react';
import { RemoteParticipant, VideoStreamRenderer, RemoteVideoStream, VideoStreamRendererView } from '@azure/communication-calling';
import { UserX, Video, VideoOff } from 'lucide-react';

interface RemoteParticipantViewProps {
  participant: RemoteParticipant;
}

const RemoteParticipantView: React.FC<RemoteParticipantViewProps> = ({ participant }) => {
  const videoRef = useRef<HTMLDivElement>(null);
  const [videoRenderer, setVideoRenderer] = useState<VideoStreamRenderer | null>(null);
  const [rendererView, setRendererView] = useState<VideoStreamRendererView | null>(null);
  const [hasVideo, setHasVideo] = useState(false);
  const [displayName, setDisplayName] = useState<string>('');

  useEffect(() => {
    // Set display name - handle different identifier types
    let userId = 'Unknown User';
    const identifier = participant.identifier;
    
    if ('communicationUserId' in identifier) {
      userId = identifier.communicationUserId;
    } else if ('phoneNumber' in identifier) {
      userId = identifier.phoneNumber;
    } else if ('microsoftTeamsUserId' in identifier) {
      userId = identifier.microsoftTeamsUserId;
    } else if ('id' in identifier) {
      userId = identifier.id;
    }
    
    setDisplayName(userId.substring(0, 8));

    // Handle video streams
    const handleVideoStreams = () => {
      const videoStreams = participant.videoStreams;
      if (videoStreams.length > 0) {
        const videoStream = videoStreams[0] as RemoteVideoStream;
        if (videoStream.isAvailable) {
          startRemoteVideo(videoStream);
          setHasVideo(true);
        }
      } else {
        stopRemoteVideo();
        setHasVideo(false);
      }
    };

    // Set up event listeners
    participant.on('videoStreamsUpdated', (e) => {
      e.added.forEach((stream: RemoteVideoStream) => {
        if (stream.isAvailable) {
          startRemoteVideo(stream);
          setHasVideo(true);
        }
      });

      e.removed.forEach(() => {
        stopRemoteVideo();
        setHasVideo(false);
      });
    });

    // Initial check
    handleVideoStreams();

    return () => {
      stopRemoteVideo();
    };
  }, [participant]);

  const startRemoteVideo = async (remoteVideoStream: RemoteVideoStream) => {
    try {
      // Clean up existing video first
      stopRemoteVideo();

      const renderer = new VideoStreamRenderer(remoteVideoStream);
      const view = await renderer.createView();
      
      if (videoRef.current) {
        videoRef.current.innerHTML = '';
        videoRef.current.appendChild(view.target);
      }

      setVideoRenderer(renderer);
      setRendererView(view);
    } catch (error) {
      console.error('Error starting remote video:', error);
    }
  };

  const stopRemoteVideo = () => {
    if (rendererView) {
      rendererView.dispose();
      setRendererView(null);
    }
    if (videoRenderer) {
      videoRenderer.dispose();
      setVideoRenderer(null);
    }
    if (videoRef.current) {
      videoRef.current.innerHTML = '';
    }
  };

  return (
    <div className="bg-gray-800 rounded-xl overflow-hidden relative shadow-lg">
      {hasVideo ? (
        <div ref={videoRef} className="w-full h-full" />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <div className="text-center">
            <div className="bg-gray-700 p-4 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
              <UserX className="w-8 h-8 text-gray-400" />
            </div>
            <p className="text-gray-300 font-medium mb-1">{displayName}</p>
            <div className="flex items-center justify-center space-x-1 text-gray-500">
              <VideoOff className="w-4 h-4" />
              <span className="text-sm">Video off</span>
            </div>
          </div>
        </div>
      )}

      {/* Participant Info Overlay */}
      <div className="absolute bottom-2 left-2 bg-black bg-opacity-60 text-white px-2 py-1 rounded text-xs flex items-center space-x-1">
        {hasVideo ? (
          <Video className="w-3 h-3" />
        ) : (
          <VideoOff className="w-3 h-3" />
        )}
        <span>{displayName}</span>
      </div>

      {/* Connection Status */}
      <div className="absolute top-2 right-2">
        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
      </div>
    </div>
  );
};

export default RemoteParticipantView;