import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CallClient, CallAgent, DeviceManager, Call, RemoteParticipant, LocalVideoStream, VideoStreamRenderer, VideoStreamRendererView } from '@azure/communication-calling';
import { AzureCommunicationTokenCredential } from '@azure/communication-common';
import { Phone, PhoneOff, AlertCircle, Video, VideoOff, Mic, MicOff } from 'lucide-react';
import VideoGallery from './VideoGallery';
import { VideoGalleryLocalParticipant } from '@azure/communication-react';

interface CallState {
  callAgent: CallAgent | null;
  deviceManager: DeviceManager | null;
  call: Call | null;
  localVideoStream: LocalVideoStream | null;
  localVideoRenderer: VideoStreamRenderer | null;
  localRendererView: VideoStreamRendererView | null;
  isCallConnected: boolean;
  isVideoEnabled: boolean;
  isMuted: boolean;
  remoteParticipants: RemoteParticipant[];
}

const VideoCallPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [callState, setCallState] = useState<CallState>({
    callAgent: null,
    deviceManager: null,
    call: null,
    localVideoStream: null,
    localVideoRenderer: null,
    localRendererView: null,
    isCallConnected: false,
    isVideoEnabled: true,
    isMuted: false,
    remoteParticipants: []
  });
  const [localParticipant, setLocalParticipant] = useState<VideoGalleryLocalParticipant | null>(null);
  const [error, setError] = useState<string>('');
  const [isInitializing, setIsInitializing] = useState(true);
  const localVideoRef = useRef<HTMLDivElement>(null);
  const callClientRef = useRef<CallClient | null>(null);
  const isInitializedRef = useRef<boolean>(false);

  // Get query parameters
  const acsToken = searchParams.get('acsToken');
  const communicationUserId = searchParams.get('communicationUserId');
  const roomId = searchParams.get('roomId');

  useEffect(() => {
    if (!acsToken || !communicationUserId || !roomId) {
      setError('Missing required query parameters: acsToken, communicationUserId, and roomId are required');
      setIsInitializing(false);
      return;
    }

    // Prevent multiple initializations
    if (isInitializedRef.current) {
      return;
    }

    initializeACS();

    return () => {
      cleanup();
    };
  }, [acsToken, communicationUserId, roomId]);

  const initializeACS = async () => {
    try {
      setError('');
      setIsInitializing(true);

      // Clean up any existing instances first
      await cleanup();

      // Initialize CallClient
      const callClient = new CallClient();
      callClientRef.current = callClient;
      const tokenCredential = new AzureCommunicationTokenCredential(acsToken!);

      // Create CallAgent
      const callAgent = await callClient.createCallAgent(tokenCredential);

      // Initialize DeviceManager
      const deviceManager = await callClient.getDeviceManager();

      // Get local video stream
      const cameras = await deviceManager.getCameras();
      let localVideoStream: LocalVideoStream | null = null;

      if (cameras.length > 0) {
        localVideoStream = new LocalVideoStream(cameras[0]);
        await startLocalVideo(localVideoStream);
      }

      setCallState(prev => ({
        ...prev,
        callAgent,
        deviceManager,
        localVideoStream
      }));

      // Mark as initialized
      isInitializedRef.current = true;

      // Auto-join the room
      await joinRoom(callAgent, localVideoStream);
      setIsInitializing(false);

    } catch (err) {
      console.error('Failed to initialize ACS:', err);
      setError(`Failed to initialize: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setIsInitializing(false);
      isInitializedRef.current = false;
    }
  };

  const startLocalVideo = async (localVideoStream: LocalVideoStream) => {
    try {
      const renderer = new VideoStreamRenderer(localVideoStream);
      const view = await renderer.createView();

      if (localVideoRef.current) {
        localVideoRef.current.appendChild(view.target);
      }

      setCallState(prev => ({
        ...prev,
        localVideoRenderer: renderer,
        localRendererView: view
      }));
    } catch (err) {
      console.error('Failed to start local video:', err);
    }
  };

  const joinRoom = async (callAgent: CallAgent, localVideoStream: LocalVideoStream | null) => {
    try {
      const callOptions = {
        videoOptions: localVideoStream ? { localVideoStreams: [localVideoStream] } : undefined
      };

      const call = await callAgent.join({ roomId: roomId! }, callOptions);

      // Set up call event handlers
      call.on('stateChanged', () => {
        setCallState(prev => ({
          ...prev,
          isCallConnected: call.state === 'Connected'
        }));
      });

      call.on('remoteParticipantsUpdated', (e) => {
        setCallState(prev => ({
          ...prev,
          remoteParticipants: [...call.remoteParticipants]
        }));

        // Handle new participants
        e.added.forEach((participant: RemoteParticipant) => {
          console.log('Participant joined:', participant.identifier);
        });

        // Handle removed participants
        e.removed.forEach((participant: RemoteParticipant) => {
          console.log('Participant left:', participant.identifier);
        });
      });

      setCallState(prev => ({
        ...prev,
        call,
        isCallConnected: call.state === 'Connected',
        remoteParticipants: [...call.remoteParticipants]
      }));

    } catch (err) {
      console.error('Failed to join room:', err);
      setError(`Failed to join room: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  };

  const leaveCall = async () => {
    try {
      if (callState.call) {
        await callState.call.hangUp();
      }
      await cleanup();
      setCallState(prev => ({
        ...prev,
        call: null,
        isCallConnected: false,
        remoteParticipants: []
      }));
    } catch (err) {
      console.error('Failed to leave call:', err);
    }
  };

  const toggleVideo = async () => {
    try {
      if (callState.isVideoEnabled && callState.localVideoStream) {
        // Turn off video
        if (callState.call) {
          await callState.call.stopVideo(callState.localVideoStream);
        }
        if (localVideoRef.current) {
          localVideoRef.current.innerHTML = '';
        }
        setCallState(prev => ({ ...prev, isVideoEnabled: false }));
      } else {
        // Turn on video
        if (callState.localVideoStream) {
          if (callState.call) {
            await callState.call.startVideo(callState.localVideoStream);
          }
          await startLocalVideo(callState.localVideoStream);
          setCallState(prev => ({ ...prev, isVideoEnabled: true }));
        }
      }
    } catch (err) {
      console.error('Failed to toggle video:', err);
    }
  };

  const toggleMute = async () => {
    try {
      if (callState.call) {
        if (callState.isMuted) {
          // Unmute
          await callState.call.unmute();
          setCallState(prev => ({ ...prev, isMuted: false }));
        } else {
          // Mute
          await callState.call.mute();
          setCallState(prev => ({ ...prev, isMuted: true }));
        }
      }
    } catch (err) {
      console.error('Failed to toggle mute:', err);
    }
  };

  const cleanup = async () => {
    try {
      // Clean up local video
      if (callState.localRendererView) {
        callState.localRendererView.dispose();
      }
      if (callState.localVideoRenderer) {
        callState.localVideoRenderer.dispose();
      }
      if (localVideoRef.current) {
        localVideoRef.current.innerHTML = '';
      }

      // Hang up call if active
      if (callState.call) {
        await callState.call.hangUp();
      }

      // Dispose call agent
      if (callState.callAgent) {
        await callState.callAgent.dispose();
      }

      // Clear refs
      callClientRef.current = null;
      isInitializedRef.current = false;

      // Reset state
      setCallState({
        callAgent: null,
        deviceManager: null,
        call: null,
        localVideoStream: null,
        localVideoRenderer: null,
        localRendererView: null,
        isCallConnected: false,
        isVideoEnabled: true,
        isMuted: false,
        remoteParticipants: []
      });
    } catch (err) {
      console.error('Error during cleanup:', err);
    }
  };

  if (isInitializing || !localParticipant) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-2xl p-8 text-center max-w-md mx-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <h2 className="text-xl font-semibold text-gray-800 mb-2">Initializing Video Call</h2>
          <p className="text-gray-600">Setting up your connection...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 text-center max-w-md mx-4">
          <div className="bg-red-100 p-4 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Connection Error</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => window.location.href = '/'}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition-colors"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gray-900 relative overflow-hidden">
      {/* Video Gallery */}
      <div className="absolute inset-0">
        <VideoGallery remoteParticipants={callState.remoteParticipants} localParticipant={localParticipant} />
      </div>

      {/* Local Video - Bottom Right Corner */}
      <div className="absolute bottom-4 right-4 w-64 h-48 bg-gray-800 rounded-xl overflow-hidden shadow-2xl border-2 border-gray-700">
        {callState.isVideoEnabled ? (
          <div ref={localVideoRef} className="w-full h-full" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-center">
              <VideoOff className="w-8 h-8 text-gray-500 mx-auto mb-2" />
              <p className="text-gray-400 text-sm">Video off</p>
            </div>
          </div>
        )}

        {/* Local Video Label */}
        <div className="absolute bottom-2 left-2 bg-black bg-opacity-60 text-white px-2 py-1 rounded text-xs">
          You
        </div>
      </div>

      {/* Call Controls - Bottom Center */}
      <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2">
        <div className="bg-black bg-opacity-80 rounded-full px-6 py-4 flex items-center space-x-4">
          <button
            onClick={toggleMute}
            className={`p-3 rounded-full transition-colors ${callState.isMuted
              ? 'bg-red-600 hover:bg-red-700 text-white'
              : 'bg-gray-700 hover:bg-gray-600 text-white'
              }`}
          >
            {callState.isMuted ? (
              <MicOff className="w-5 h-5" />
            ) : (
              <Mic className="w-5 h-5" />
            )}
          </button>

          <button
            onClick={toggleVideo}
            className={`p-3 rounded-full transition-colors ${callState.isVideoEnabled
              ? 'bg-gray-700 hover:bg-gray-600 text-white'
              : 'bg-red-600 hover:bg-red-700 text-white'
              }`}
          >
            {callState.isVideoEnabled ? (
              <Video className="w-5 h-5" />
            ) : (
              <VideoOff className="w-5 h-5" />
            )}
          </button>

          <button
            onClick={leaveCall}
            className="bg-red-600 hover:bg-red-700 text-white p-3 rounded-full transition-colors"
          >
            <PhoneOff className="w-5 h-5" />
          </button>

          {/* Connection Status */}
          <div className="flex items-center space-x-2 ml-4">
            <div className={`w-2 h-2 rounded-full ${callState.isCallConnected ? 'bg-green-500' : 'bg-yellow-500'
              }`} />
            <span className="text-white text-sm">
              {callState.isCallConnected ? 'Connected' : 'Connecting...'}
            </span>
          </div>
        </div>
      </div>

      {/* Top Bar - Call Info */}
      <div className="absolute top-4 left-4 right-4">
        <div className="bg-black bg-opacity-60 rounded-lg px-4 py-2 flex items-center justify-between text-white">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-600 p-2 rounded-full">
              <Phone className="w-4 h-4" />
            </div>
            <div>
              <h1 className="font-semibold">Video Call</h1>
              <p className="text-sm text-gray-300">Room: {roomId}</p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-sm font-medium">
              {callState.remoteParticipants.length} participant{callState.remoteParticipants.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoCallPage;