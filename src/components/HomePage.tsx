import React from 'react';
import { Video, Users, Phone, ArrowRight, Link } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [urlInput, setUrlInput] = React.useState('');
  const [error, setError] = React.useState('');

  const handleJoinCall = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!urlInput.trim()) {
      setError('Please enter a valid URL');
      return;
    }

    try {
      const url = new URL(urlInput);
      const acsToken = url.searchParams.get('acsToken');
      const communicationUserId = url.searchParams.get('communicationUserId');
      const roomId = url.searchParams.get('roomid') || url.searchParams.get('roomId'); // Support both formats

      if (!acsToken || !communicationUserId || !roomId) {
        setError('URL must contain acsToken, communicationUserId, and roomid (or roomId) parameters');
        return;
      }

      // Navigate to video page with extracted parameters
      navigate(`/video-room?acsToken=${encodeURIComponent(acsToken)}&communicationUserId=${encodeURIComponent(communicationUserId)}&roomId=${encodeURIComponent(roomId)}`);
    } catch (err) {
      setError('Please enter a valid URL format');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="max-w-4xl mx-auto text-center">
        <div className="bg-white rounded-2xl shadow-xl p-8 md:p-12">
          <div className="flex justify-center mb-6">
            <div className="bg-blue-100 p-4 rounded-full">
              <Video className="w-12 h-12 text-blue-600" />
            </div>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Azure Video Calling
          </h1>
          
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            Connect with others through high-quality video calls powered by Azure Communication Services
          </p>

          {/* URL Input Form */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6 mb-8">
            <div className="flex items-center justify-center mb-4">
              <Link className="w-6 h-6 text-blue-600 mr-2" />
              <h3 className="text-lg font-semibold text-blue-900">Join Video Call</h3>
            </div>
            
            <form onSubmit={handleJoinCall} className="space-y-4">
              <div>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Paste your video call URL here (e.g., https://example.com/video?acsToken=...&communicationUserId=...&roomId=...)"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                />
              </div>
              
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                  <p className="text-red-700 text-sm">{error}</p>
                </div>
              )}
              
              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 flex items-center justify-center space-x-2"
              >
                <span>Join Call</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <div className="bg-gray-50 p-6 rounded-xl">
              <Users className="w-8 h-8 text-blue-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Multi-participant</h3>
              <p className="text-gray-600">Join rooms with multiple participants in high-definition video</p>
            </div>
            
            <div className="bg-gray-50 p-6 rounded-xl">
              <Phone className="w-8 h-8 text-blue-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Easy Integration</h3>
              <p className="text-gray-600">Simple URL-based joining with Azure Communication Services</p>
            </div>
            
            <div className="bg-gray-50 p-6 rounded-xl">
              <Video className="w-8 h-8 text-blue-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Crystal Clear</h3>
              <p className="text-gray-600">High-quality video streaming with automatic optimization</p>
            </div>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Manual URL Format</h3>
            <p className="text-gray-700 text-sm">
              Or manually navigate to <code className="bg-gray-100 px-2 py-1 rounded">/video</code> with the required query parameters:
            </p>
            <ul className="text-gray-700 text-sm mt-2 space-y-1">
              <li>• <code>acsToken</code> - Your Azure Communication Services access token</li>
              <li>• <code>communicationUserId</code> - Your communication user ID</li>
              <li>• <code>roomid</code> or <code>roomId</code> - The room ID to join</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomePage;