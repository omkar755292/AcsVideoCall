import React, { useState } from 'react';
import { Modal, Button, message } from 'antd';
import { CopyOutlined, CheckOutlined } from '@ant-design/icons';

const ReviewModal = ({
    visible,
    onClose,
    review,
    doctorName,
    onRedirectToGMB,
    loading = false,
    onSubmitAfterCopy = null
}) => {
    const [copied, setCopied] = useState(false);

    const handleCopyReview = async (shouldSubmitAfterCopy = true) => {
        try {
            await navigator.clipboard.writeText(review);
            setCopied(true);
            message.success('Review copied to clipboard!');

            // If there's a callback to submit form after copy, call it
            if (onSubmitAfterCopy && shouldSubmitAfterCopy) {
                setTimeout(() => {
                    onSubmitAfterCopy();
                    onClose()
                }, 1000); // Small delay to show the copy success
            }

            // Auto-redirect to Google My Business after 2 seconds if URL exists
            if (onRedirectToGMB) {
                setTimeout(() => {
                    onRedirectToGMB();
                }, 2000);
            }

            // Reset copied state after 2 seconds
            setTimeout(() => {
                setCopied(false);
            }, 1000);
        } catch (err) {
            console.error('Failed to copy text: ', err);
            message.error('Failed to copy review');
        }
    };

    const handleCancel = () => {
        onClose();
        setCopied(false);
        // Auto-redirect to Google My Business after 2 seconds if URL exists
        if (onRedirectToGMB) {
            setTimeout(() => {
                onRedirectToGMB();
            }, 2000);
        }
    };

    return (
        <Modal
            title={
                <div className="text-center">
                    <h4 className="mb-2">Generating review with OpenAi</h4>
                    <p className="text-muted mb-0">Your review for {doctorName}</p>
                </div>
            }
            open={visible}
            onCancel={handleCancel}
            footer={null}
            width={600}
            centered
            className="review-modal"
        >
            <div className="p-3">
                <div className="mb-4">
                    <label className="form-label fw-bold">Generated Review:</label>
                    <div
                        className="border rounded p-3 bg-light"
                        style={{
                            minHeight: '120px',
                            fontSize: '14px',
                            lineHeight: '1.6',
                            whiteSpace: 'pre-wrap'
                        }}
                    >
                        {loading ? (
                            <div className="text-center">
                                <div className="spinner-border spinner-border-sm me-2" role="status">
                                    <span className="visually-hidden">Loading...</span>
                                </div>
                                Generating your review...
                            </div>
                        ) : (
                            review || 'No review generated'
                        )}
                    </div>
                </div>

                {!loading && review && (
                    <div className="d-flex flex-column gap-3">
                        <Button
                            type="default"
                            icon={copied ? <CheckOutlined /> : <CopyOutlined />}
                            onClick={() => handleCopyReview(false)}
                            block
                            size="large"
                            className={copied ? 'border-success text-success' : ''}
                        >
                            {copied ? 'Copied!' : 'Copy Review'}
                        </Button>


                        <div className="text-center">
                            <small className="text-muted">
                                The review will be copied to your clipboard. You can then paste it on Google My Business.
                            </small>
                        </div>
                    </div>
                )}

                {loading && (
                    <div className="text-center">
                        <Button type="default" onClick={onClose} disabled>
                            Please wait...
                        </Button>
                    </div>
                )}
            </div>
        </Modal>
    );
};

export default ReviewModal;
