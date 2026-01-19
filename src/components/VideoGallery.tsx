import React from 'react';
import { RemoteParticipant } from '@azure/communication-calling';
import { VideoGallery as AzureVideoGallery, VideoGalleryLocalParticipant, VideoGalleryRemoteParticipant } from '@azure/communication-react';

interface VideoGalleryProps {
    remoteParticipants: RemoteParticipant[];
    localParticipant: VideoGalleryLocalParticipant;
}

const VideoGalleryComponent: React.FC<VideoGalleryProps> = ({
    remoteParticipants,
    localParticipant
}) => {
    const convertedRemoteParticipants: VideoGalleryRemoteParticipant[] = remoteParticipants.map(participant => {
        // Extract user ID from participant identifier
        const identifier = participant.identifier;
        let userId: string;

        // Handle different types of identifiers
        if ('communicationUserId' in identifier) {
            userId = identifier.communicationUserId;
        } else if ('id' in identifier) {
            userId = identifier.id;
        } else {
            userId = 'unknown-user';
        }

        return {
            userId,
            displayName: userId.substring(0, 8),
            isMuted: participant.isMuted
        };
    });

    return (
        <div className="w-full h-full">
            <AzureVideoGallery
                localParticipant={localParticipant}
                remoteParticipants={convertedRemoteParticipants}
                maxRemoteVideoStreams={9}
                layout="floatingLocalVideo"
                showMuteIndicator={true}
                styles={{
                    root: {
                        height: '100%',
                        width: '100%',
                        backgroundColor: '#111827', // gray-900
                    }
                }}
            />
        </div>
    );
};

export default VideoGalleryComponent;
