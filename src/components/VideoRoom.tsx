import { VideoGallery, VideoGalleryLocalParticipant, VideoGalleryRemoteParticipant } from "@azure/communication-react";
import { Button, message } from "antd";
import { AudioMutedOutlined, AudioOutlined, PhoneOutlined, VideoCameraOutlined } from "@ant-design/icons";
import { useState, useEffect, useMemo, useRef } from 'react';
import {
    LocalVideoStream,
    VideoStreamRenderer,
    VideoStreamRendererView,
    DeviceManager,
    RemoteParticipant,
    RemoteVideoStream,
    CallClient,
} from "@azure/communication-calling";
import { AzureCommunicationTokenCredential } from "@azure/communication-common";

const VideoRoom = () => {
    const [isVideoEnabled, setIsVideoEnabled] = useState(true);
    const [isAudioEnabled, setIsAudioEnabled] = useState(true);
    const [isEndingCall, setIsEndingCall] = useState(false);
    const [isInitializing, setIsInitializing] = useState(false);

    // Get parameters from URL
    const searchParams = new URLSearchParams(window.location.search);
    const acsToken = searchParams.get('acsToken');
    const communicationUserId = searchParams.get('communicationUserId');
    const roomId = searchParams.get('roomId');


    const [localRendererView, setLocalRendererView] = useState<VideoStreamRendererView | null>(null);
    const [localVideoStream, setLocalVideoStream] = useState<LocalVideoStream | null>(null);
    const [remoteRendererViews, setRemoteRendererViews] = useState<Record<string, VideoStreamRendererView>>({});
    const [remoteParticipants, setRemoteParticipants] = useState<RemoteParticipant[]>([]);

    const callAgentRef = useRef<any>(null);
    const callClientRef = useRef<any>(null);
    const deviceManagerRef = useRef<DeviceManager | null>(null);
    const callRef = useRef<any>(null);
    const localVideoStreamRef = useRef<any>(null);


    // Keep track of event handlers per participant for clean unsubscribe
    const participantHandlersRef = useRef<Record<string, {
        onMute: () => void;
        onStateChanged: () => void;
        onDisplayNameChanged: () => void;
        onStreamsUpdated: (e?: any) => void;
        streamHandlers: Record<string, (e?: any) => void>;
    }>>({});

    const getParticipantUserId = (participant: RemoteParticipant): string => {
        if ('communicationUserId' in participant.identifier) {
            return participant.identifier.communicationUserId;
        } else if ('phoneNumber' in participant.identifier) {
            return participant.identifier.phoneNumber;
        } else if ('rawId' in participant.identifier) {
            return participant.identifier.rawId || 'unknown';
        }
        return 'unknown';
    };

    const subscribeToParticipant = (participant: RemoteParticipant) => {
        const userId = getParticipantUserId(participant);
        if (participantHandlersRef.current[userId]) {
            return; // already subscribed
        }

        const onMute = () => {
            setRemoteParticipants([...callRef.current.remoteParticipants]);
        };

        const onStateChanged = () => {
            setRemoteParticipants([...callRef.current.remoteParticipants]);
        };

        const onDisplayNameChanged = () => {
            setRemoteParticipants([...callRef.current.remoteParticipants]);
        };

        const onStreamsUpdated = (ev?: any) => {
            try {
                const added = ev?.added ?? [];
                const removed = ev?.removed ?? [];
                added.forEach((s: RemoteVideoStream) => {
                    const key = `${userId}-${s.id}`;
                    const onAvailableChanged = () => {
                        setRemoteParticipants([...callRef.current.remoteParticipants]);
                    };
                    s.on('isAvailableChanged', onAvailableChanged);
                    if (!participantHandlersRef.current[userId]) {
                        participantHandlersRef.current[userId] = { onMute, onStateChanged, onDisplayNameChanged, onStreamsUpdated, streamHandlers: {} };
                    }
                    participantHandlersRef.current[userId].streamHandlers[key] = onAvailableChanged;
                });
                removed.forEach((s: RemoteVideoStream) => {
                    const key = `${userId}-${s.id}`;
                    const handler = participantHandlersRef.current[userId]?.streamHandlers[key];
                    if (handler) {
                        s.off('isAvailableChanged', handler);
                        delete participantHandlersRef.current[userId].streamHandlers[key];
                    }
                });
            } catch { /* noop */ }
            setRemoteParticipants([...callRef.current.remoteParticipants]);
        };

        participantHandlersRef.current[userId] = { onMute, onStateChanged, onDisplayNameChanged, onStreamsUpdated, streamHandlers: {} };

        participant.on('isMutedChanged', onMute);
        participant.on('stateChanged', onStateChanged);
        participant.on('displayNameChanged', onDisplayNameChanged);
        participant.on('videoStreamsUpdated', onStreamsUpdated);

        // Attach for existing streams
        try {
            participant.videoStreams.forEach((s: RemoteVideoStream) => {
                const key = `${userId}-${s.id}`;
                const onAvailableChanged = () => {
                    setRemoteParticipants([...callRef.current.remoteParticipants]);
                };
                s.on('isAvailableChanged', onAvailableChanged);
                participantHandlersRef.current[userId].streamHandlers[key] = onAvailableChanged;
            });
        } catch { /* noop */ }
    };

    const unsubscribeFromParticipant = (participant: RemoteParticipant) => {
        const userId = getParticipantUserId(participant);
        const handlers = participantHandlersRef.current[userId];
        if (!handlers) return;
        participant.off('isMutedChanged', handlers.onMute);
        participant.off('stateChanged', handlers.onStateChanged);
        participant.off('videoStreamsUpdated', handlers.onStreamsUpdated);
        participant.off('displayNameChanged', handlers.onDisplayNameChanged);
        try {
            participant.videoStreams.forEach((s: RemoteVideoStream) => {
                const key = `${userId}-${s.id}`;
                const h = handlers.streamHandlers[key];
                if (h) {
                    s.off('isAvailableChanged', h);
                    delete handlers.streamHandlers[key];
                }
            });
        } catch { /* noop */ }
        delete participantHandlersRef.current[userId];
    };

    useEffect(() => {

        const initializeCall = async () => {


            if (!roomId || !acsToken) {
                message.error('Missing room ID or access token. Please check the meeting link.');
                return;
            }

            if (!acsToken.trim()) {
                message.error('Invalid access token. Please check the meeting link.');
                return;
            }


            // Prevent multiple initialization attempts
            if (isInitializing) {
                console.log('Already initializing, skipping...');
                return;
            }

            setIsInitializing(true);

            // Dispose existing CallAgent if it exists and wait for disposal
            if (callAgentRef.current) {
                console.log('Disposing existing CallAgent...');
                try {
                    await callAgentRef.current.dispose();
                    console.log('CallAgent disposed successfully');
                } catch (error) {
                    console.warn('Error disposing CallAgent:', error);
                }
                callAgentRef.current = null;
            }

            // Add a small delay to ensure disposal is complete
            await new Promise(resolve => setTimeout(resolve, 100));

            // Create ACS Call Agent
            const tokenCredential = new AzureCommunicationTokenCredential(acsToken);
            const callClient = new CallClient();
            const callAgent = await callClient.createCallAgent(tokenCredential, { displayName: 'Patient' });

            // Store references for cleanup
            callClientRef.current = callClient;
            callAgentRef.current = callAgent;

            // Ask permissions
            deviceManagerRef.current = await callClientRef.current.getDeviceManager();
            if (!deviceManagerRef.current) {
                throw new Error('Failed to get device manager');
            }
            console.log('device geted')
            await deviceManagerRef.current.askDevicePermission({ audio: true, video: true });
            const localCameras = await deviceManagerRef.current.getCameras();
            const localVideoStream = new LocalVideoStream(localCameras[0]);
            localVideoStreamRef.current = localVideoStream;

            const call = callAgentRef.current.join({ roomId }, {
                videoOptions: localCameras.length > 0 ? {
                    isVideoEnabled: isVideoEnabled,
                    localVideoStreams: [localVideoStream]
                } : undefined,
                audioOptions: {
                    muted: !isAudioEnabled
                }
            });
            callRef.current = call;

            await initializeLocalVideo();

            // Set up call event listeners
            call.on('stateChanged', () => {
                console.log('Call state changed:', call.state);
            });

            // Subscribe existing participants (if any) when joining
            call.remoteParticipants.forEach((p: RemoteParticipant) => subscribeToParticipant(p));
            // Set initial remote participants state
            setRemoteParticipants([...call.remoteParticipants]);

            call.on('remoteParticipantsUpdated', (e: { added: RemoteParticipant[]; removed: RemoteParticipant[] }) => {
                // Manage subscriptions
                e.added.forEach((participant: RemoteParticipant) => subscribeToParticipant(participant));
                e.removed.forEach((participant: RemoteParticipant) => unsubscribeFromParticipant(participant));
                // Authoritatively reflect SDK state in React state
                setRemoteParticipants([...call.remoteParticipants]);
            });

        }

        initializeCall();



        return () => {
            try {
                callRef.current?.remoteParticipants?.forEach((p: RemoteParticipant) => unsubscribeFromParticipant(p));
            } catch { }
            if (callRef.current) callRef.current.hangUp();
            if (localVideoStream) localVideoStream.dispose();
            if (callAgentRef.current) callAgentRef.current.dispose();

        };
    }, [acsToken, communicationUserId, roomId]);

    const initializeLocalVideo = async () => {
        try {
            if (!deviceManagerRef.current) return;
            const cameras = await deviceManagerRef.current.getCameras();
            if (cameras.length === 0) return;

            const videoStream = new LocalVideoStream(cameras[0]);
            setLocalVideoStream(videoStream);

            const renderer = new VideoStreamRenderer(videoStream);
            const view = await renderer.createView({ scalingMode: "Crop" });
            setLocalRendererView(view);
        } catch (err) {
            console.error("Error initializing local video:", err);
        }
    };


   const localVideoElement = useMemo(() => {
        if (!localRendererView) return undefined;
        return localRendererView.target;
    }, [localRendererView]);

    // Use useMemo to create a new local participant object when states change
    const LocalParticipant = useMemo<VideoGalleryLocalParticipant>(() => ({
        userId: communicationUserId!,
        displayName: 'You',
        isMuted: !isAudioEnabled,
        videoStream: {
            isAvailable: isVideoEnabled,
            renderElement: localVideoElement
        }
    }), [isVideoEnabled, isAudioEnabled, localVideoElement]);

    // Debug log to see state changes
    useEffect(() => {
        console.log('LocalParticipant updated:', {
            isMuted: LocalParticipant.isMuted,
            videoAvailable: LocalParticipant.videoStream?.isAvailable
        });
    }, [LocalParticipant]);

    const RemoteParticipants = useMemo<VideoGalleryRemoteParticipant[]>(() => {
        return remoteParticipants.map((participant) => {
            let userId = 'unknown';
            if ('communicationUserId' in participant.identifier) {
                userId = participant.identifier.communicationUserId;
            } else if ('phoneNumber' in participant.identifier) {
                userId = participant.identifier.phoneNumber;
            } else if ('rawId' in participant.identifier) {
                userId = participant.identifier.rawId || 'unknown';
            }

            const availableStream = participant.videoStreams.find(s => s.isAvailable);

            return {
                userId,
                displayName: participant.displayName || 'Remote User',
                isMuted: participant.isMuted,
                videoStream: {
                    isAvailable: !!availableStream,
                    renderElement: remoteRendererViews[userId]?.target
                }
            };
        });
    }, [remoteParticipants, remoteRendererViews]);


    // Debug log to see state changes
    useEffect(() => {
        console.log('RemoteParticipants updated:', RemoteParticipants.map((p) => ({
            userId: p.userId,
            isMuted: p.isMuted,
            videoAvailable: p.videoStream?.isAvailable
        })));
    }, [RemoteParticipants]);

    const handleStopVideo = () => {
        setIsVideoEnabled(false);
    }

    const handleStartVideo = async () => {
        setIsVideoEnabled(true);
    }

    const handleMuteAudio = () => {
        setIsAudioEnabled(false);
    }

    const handleUnmuteAudio = () => {
        setIsAudioEnabled(true);
    }

    const handleEndCall = () => {
        setIsEndingCall(true);
    }



    return (
        <div style={{
            height: '100vh',
            width: '100vw',
            position: 'fixed',
            top: 0,
            left: 0,
            backgroundColor: '#000',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
        }}>
            {/* Main Video Area */}
            <div style={{
                flex: 1,
                position: 'relative',
                width: '100%',
                height: '100%'
            }}>
                {RemoteParticipants.length === 0 ? (
                    <div className="d-flex flex-column align-items-center justify-content-center h-100"
                        style={{
                            backgroundColor: '#f8f9fa',
                            position: 'relative',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            minHeight: '100vh',
                            width: '100%'
                        }}>

                        {/* Main content */}
                        <div className="text-center" style={{
                            maxWidth: '400px',
                            padding: '2rem',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}>
                            {/* Logo */}
                            {/* <div style={{ marginBottom: '2rem' }}>
                                    <Image alt="logo" width={200} height={50} src="/logo1.png" />
                                </div> */}

                            {/* Animated waiting indicator */}
                            <div style={{ marginBottom: '1.5rem' }}>
                                <div style={{
                                    width: '40px',
                                    height: '40px',
                                    border: '3px solid #e9ecef',
                                    borderTop: '3px solid #6c757d',
                                    borderRadius: '50%',
                                    animation: 'spin 1s linear infinite',
                                    margin: '0 auto'
                                }} />
                                {/* CSS animations */}
                                <style>{`
                @keyframes spin {
                  0% { transform: rotate(0deg); }
                  100% { transform: rotate(360deg); }
                }
              `}</style>
                            </div>

                            {/* Main message */}
                            <h3 style={{
                                color: '#343a40',
                                fontSize: '20px',
                                fontWeight: '500',
                                marginBottom: '0.5rem',
                                textAlign: 'center'
                            }}>
                                Waiting for Other Participant
                            </h3>

                            {/* Sub message */}
                            <p style={{
                                color: '#6c757d',
                                fontSize: '14px',
                                marginBottom: '1.5rem',
                                lineHeight: '1.4'
                            }}>
                                <br />Your consultation will begin shortly.
                            </p>

                            {/* Simple status */}
                            <div style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                padding: '0.5rem 1rem',
                                backgroundColor: '#e9ecef',
                                borderRadius: '20px',
                                fontSize: '12px',
                                color: '#495057'
                            }}>
                                <div style={{
                                    width: '6px',
                                    height: '6px',
                                    backgroundColor: '#28a745',
                                    borderRadius: '50%'
                                }} />
                                Connection Ready
                            </div>
                        </div>
                    </div>
                ) : (
                    <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0
                    }}>

                        <VideoGallery
                            layout="floatingLocalVideo"
                            localParticipant={LocalParticipant}
                            remoteParticipants={RemoteParticipants}

                            styles={{
                                root: {
                                    height: '100%',
                                    width: '100%',
                                },
                                localVideo: {
                                    position: 'absolute',
                                    top: '20px',
                                    right: '20px',
                                    width: '200px',
                                    height: '150px',
                                    borderRadius: '8px',
                                    border: '2px solid #fff',
                                    zIndex: 5,
                                },
                            }}
                            remoteVideoViewOptions={{
                                scalingMode: 'Fit'
                            }}
                        />
                    </div>
                )}
            </div>

            {/* Control Bar */}
            <div style={{
                position: 'absolute',
                bottom: '30px',
                left: '50%',
                transform: 'translateX(-50%)',
                display: 'flex',
                gap: '20px',
                padding: '15px 30px',
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                borderRadius: '50px',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255, 255, 255, 0.1)'
            }}>
                <Button
                    type={isVideoEnabled ? 'primary' : 'default'}
                    icon={<VideoCameraOutlined />}
                    onClick={isVideoEnabled ? handleStopVideo : handleStartVideo}
                    style={{
                        backgroundColor: isVideoEnabled ? '#1890ff' : '#f5f5f5',
                        borderColor: isVideoEnabled ? '#1890ff' : '#d9d9d9',
                        color: isVideoEnabled ? '#fff' : '#000'
                    }}
                />
                <Button
                    type={isAudioEnabled ? 'primary' : 'default'}
                    icon={isAudioEnabled ? <AudioOutlined /> : <AudioMutedOutlined />}
                    onClick={isAudioEnabled ? handleMuteAudio : handleUnmuteAudio}
                    style={{
                        backgroundColor: isAudioEnabled ? '#1890ff' : '#f5f5f5',
                        borderColor: isAudioEnabled ? '#1890ff' : '#d9d9d9',
                        color: isAudioEnabled ? '#fff' : '#000'
                    }}
                />
                <Button
                    danger
                    type="primary"
                    icon={<PhoneOutlined />}
                    onClick={handleEndCall}
                    loading={isEndingCall}
                    disabled={isEndingCall}
                />
            </div>

        </div>
    )
}
export default VideoRoom