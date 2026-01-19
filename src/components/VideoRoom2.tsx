import {
    CallComposite,
    createAzureCommunicationCallAdapter,
    CallAdapter
} from '@azure/communication-react';
import { AzureCommunicationTokenCredential } from '@azure/communication-common';
import { useEffect, useState } from 'react';
import { Button } from 'antd';
import { AudioMutedOutlined, AudioOutlined, PhoneOutlined, VideoCameraOutlined } from '@ant-design/icons';
import { useRef } from 'react';

const VideoRoom2 = () => {
    const [adapter, setAdapter] = useState<CallAdapter | null>(null);

    // inside component
    const adapterRef = useRef<CallAdapter | null>(null);
    const [isVideoEnabled, setIsVideoEnabled] = useState(true);
    const [isAudioEnabled, setIsAudioEnabled] = useState(true);
    const [isEndingCall, setIsEndingCall] = useState(false);

    const searchParams = new URLSearchParams(window.location.search);
    const acsToken = searchParams.get('acsToken')!;
    const communicationUserId = searchParams.get('communicationUserId')!;
    const roomId = searchParams.get('roomId')!;

    const createAdapter = async () => {
        // Dispose previous adapter if exists
        if (adapterRef.current) {
            await adapterRef.current.dispose();
            adapterRef.current = null;
        }

        try {
            const credential = new AzureCommunicationTokenCredential(acsToken);
            const callAdapter = await createAzureCommunicationCallAdapter({
                userId: { communicationUserId },
                displayName: 'Patient',
                credential,
                locator: { roomId },
            });

            adapterRef.current = callAdapter;
            setAdapter(callAdapter);
        } catch (error) {
            console.error('Failed to create call adapter', error);
        }
    };


    // Initialize adapter once
    useEffect(() => {
        createAdapter();

        return () => {
            if (adapterRef.current) {
                adapterRef.current.dispose();
                adapterRef.current = null;
            }
        };
    }, [acsToken, communicationUserId, roomId]);


    // Button handlers
    const handleStopVideo = async () => {
        if (!adapter) return;
        await adapter.stopCamera();
        setIsVideoEnabled(false);
    };

    const handleStartVideo = async () => {
        if (!adapter) return;
        await adapter.startCamera();
        setIsVideoEnabled(true);
    };

    const handleMuteAudio = async () => {
        if (!adapter) return;
        await adapter.mute();
        setIsAudioEnabled(false);
    };

    const handleUnmuteAudio = async () => {
        if (!adapter) return;
        await adapter.unmute();
        setIsAudioEnabled(true);
    };

    const handleEndCall = async () => {
        if (!adapter) return;
        setIsEndingCall(true);
        await adapter.leaveCall();
        setIsEndingCall(false);
    };

    if (!adapter) {
        return (
            <div style={{ height: '100vh', display: 'grid', placeItems: 'center' }}>
                Connecting to room...
            </div>
        );
    }

    return (
        <div style={{ height: '100vh', position: 'relative' }}>
            <CallComposite
                adapter={adapter}
                options={{
                    callControls: false
                }}
            />

            {/* Custom Control Bar */}
            <div style={{
                position: 'absolute',
                bottom: '20px',          // distance from top
                left: '50%',
                transform: 'translateX(-50%)',
                display: 'flex',
                gap: '20px',
                padding: '10px 20px',
                backgroundColor: 'rgba(0, 0, 0, 0.6)',
                borderRadius: '50px',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                zIndex: 9999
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
    );
};

export default VideoRoom2;
