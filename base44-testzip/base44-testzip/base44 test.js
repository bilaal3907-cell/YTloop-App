import React, { useState, useRef, useEffect } from 'react';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Play, Pause, Sun, Moon, Bookmark, RotateCcw } from 'lucide-react';

const extractVideoId = (url) => {
    url = url.trim();
    let match = url.match(/[?&]v=([^&#]+)/);
    if (match) return match[1];
    match = url.match(/youtu\.be\/([^?&#]+)/);
    if (match) return match[1];
    match = url.match(/youtube\.com\/shorts\/([^?&#]+)/);
    if (match) return match[1];
    match = url.match(/youtube\.com\/embed\/([^?&#]+)/);
    if (match) return match[1];
    if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;
    return null;
};

const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
};

export default function Loopi() {
    const [url, setUrl] = useState('https://www.youtube.com/watch?v=BBz-Jyr23M4&pp=ygUPZ3VpdGFyIHR1dG9yaWFs');
    const [videoId, setVideoId] = useState(null);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const [startTime, setStartTime] = useState(0);
    const [endTime, setEndTime] = useState(0);
    const [isLooping, setIsLooping] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isDarkMode, setIsDarkMode] = useState(true);
    const [loopPressCount, setLoopPressCount] = useState(0);
    
    const playerRef = useRef(null);
    const containerRef = useRef(null);
    const loopCheckRef = useRef(null);
    const progressCheckRef = useRef(null);
    const stateCheckRef = useRef(null);

    // Auto-load video when URL changes
    useEffect(() => {
        const id = extractVideoId(url);
        if (id && id !== videoId) {
            setVideoId(id);
            setIsLooping(false);
        }
    }, [url]);

    useEffect(() => {
        if (!videoId) return;

        if (!window.YT) {
            const tag = document.createElement('script');
            tag.src = 'https://www.youtube.com/iframe_api';
            const firstScriptTag = document.getElementsByTagName('script')[0];
            firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
        }

        const initPlayer = () => {
            if (playerRef.current?.destroy) {
                playerRef.current.destroy();
            }

            playerRef.current = new window.YT.Player(containerRef.current, {
                videoId: videoId,
                width: '100%',
                height: '100%',
                playerVars: { modestbranding: 1, rel: 0, autoplay: 1 },
                events: {
                    onReady: (e) => {
                        const dur = e.target.getDuration();
                        setDuration(dur);
                        setEndTime(dur);
                        e.target.playVideo();
                        setIsPlaying(true);
                        
                        // Start progress tracking
                        if (progressCheckRef.current) clearInterval(progressCheckRef.current);
                        progressCheckRef.current = setInterval(() => {
                            if (playerRef.current?.getCurrentTime) {
                                setCurrentTime(playerRef.current.getCurrentTime());
                            }
                        }, 100);
                        
                        // Track play/pause state
                        if (stateCheckRef.current) clearInterval(stateCheckRef.current);
                        stateCheckRef.current = setInterval(() => {
                            if (playerRef.current?.getPlayerState) {
                                const state = playerRef.current.getPlayerState();
                                setIsPlaying(state === 1);
                            }
                        }, 200);
                    }
                }
            });
        };

        if (window.YT?.Player) {
            initPlayer();
        } else {
            window.onYouTubeIframeAPIReady = initPlayer;
        }

        return () => {
            if (loopCheckRef.current) clearInterval(loopCheckRef.current);
            if (progressCheckRef.current) clearInterval(progressCheckRef.current);
            if (stateCheckRef.current) clearInterval(stateCheckRef.current);
        };
    }, [videoId]);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Ignore if user is typing in input field
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            switch(e.key) {
                case ' ':
                    e.preventDefault();
                    handlePlayPause();
                    break;

                case 'r':
                case 'R':
                    e.preventDefault();
                    handleReset();
                    break;
                case 'ArrowLeft':
                    e.preventDefault();
                    handleSeekBackward();
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    handleSeekForward();
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    handleVolumeUp();
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    handleVolumeDown();
                    break;
                case 'm':
                case 'M':
                    e.preventDefault();
                    handleMuteToggle();
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [currentTime, loopPressCount, isPlaying, duration]);

    useEffect(() => {
        if (loopCheckRef.current) {
            clearInterval(loopCheckRef.current);
        }

        if (isLooping && playerRef.current) {
            loopCheckRef.current = setInterval(() => {
                if (playerRef.current?.getCurrentTime) {
                    const current = playerRef.current.getCurrentTime();
                    if (current >= endTime) {
                        playerRef.current.seekTo(startTime, true);
                    }
                }
            }, 100);
        }

        return () => {
            if (loopCheckRef.current) clearInterval(loopCheckRef.current);
        };
    }, [isLooping, startTime, endTime]);

    const handleToggleLoop = () => {
        if (!isLooping) {
            playerRef.current?.seekTo(startTime, true);
            playerRef.current?.playVideo();
            setIsLooping(true);
        } else {
            setIsLooping(false);
        }
    };

    const handlePlayPause = () => {
        if (isPlaying) {
            playerRef.current?.pauseVideo();
        } else {
            playerRef.current?.playVideo();
        }
    };

    const handleReset = () => {
        setStartTime(0);
        setEndTime(duration);
        setIsLooping(false);
        setLoopPressCount(0);
        // Do NOT restart the video - only reset loop points
    };

    const handleBookmark = () => {
        if (window.sidebar && window.sidebar.addPanel) {
            window.sidebar.addPanel(document.title, window.location.href, '');
        } else if (window.external && ('AddFavorite' in window.external)) {
            window.external.AddFavorite(window.location.href, document.title);
        } else {
            alert('Press ' + (navigator.userAgent.toLowerCase().indexOf('mac') !== -1 ? 'Cmd' : 'Ctrl') + '+D to bookmark this page.');
        }
    };

    const handleSeekBackward = () => {
        if (playerRef.current?.getCurrentTime) {
            const newTime = Math.max(0, playerRef.current.getCurrentTime() - 5);
            playerRef.current.seekTo(newTime, true);
        }
    };

    const handleSeekForward = () => {
        if (playerRef.current?.getCurrentTime && playerRef.current?.getDuration) {
            const newTime = Math.min(playerRef.current.getDuration(), playerRef.current.getCurrentTime() + 5);
            playerRef.current.seekTo(newTime, true);
        }
    };

    const handleVolumeUp = () => {
        if (playerRef.current?.getVolume && playerRef.current?.setVolume) {
            const currentVolume = playerRef.current.getVolume();
            playerRef.current.setVolume(Math.min(100, currentVolume + 10));
        }
    };

    const handleVolumeDown = () => {
        if (playerRef.current?.getVolume && playerRef.current?.setVolume) {
            const currentVolume = playerRef.current.getVolume();
            playerRef.current.setVolume(Math.max(0, currentVolume - 10));
        }
    };

    const handleMuteToggle = () => {
        if (playerRef.current?.isMuted && playerRef.current?.mute && playerRef.current?.unMute) {
            if (playerRef.current.isMuted()) {
                playerRef.current.unMute();
            } else {
                playerRef.current.mute();
            }
        }
    };

    const handleLoopKeyPress = () => {
        if (loopPressCount === 0) {
            setStartTime(currentTime);
            setLoopPressCount(1);
        } else if (loopPressCount === 1) {
            setEndTime(currentTime);
            setLoopPressCount(0);
        }
    };

    const bgClass = isDarkMode ? 'bg-black text-white' : 'bg-gray-50 text-gray-900';
    const inputClass = isDarkMode ? 'bg-neutral-900 border-neutral-700 text-white' : 'bg-white border-gray-300 text-gray-900';
    const cardClass = isDarkMode ? 'bg-neutral-900' : 'bg-white border border-gray-200';
    const btnSecondaryClass = isDarkMode ? 'bg-neutral-800 hover:bg-neutral-700' : 'bg-gray-200 hover:bg-gray-300 text-gray-900';
    const progressBgClass = isDarkMode ? 'bg-neutral-800' : 'bg-gray-300';
    const progressBarClass = isDarkMode ? 'bg-white' : 'bg-gray-900';
    const guideClass = isDarkMode ? 'bg-neutral-900/50 border-neutral-800' : 'bg-white/80 border-gray-200';

    return (
        <div className={`min-h-screen ${bgClass} p-6 relative overflow-hidden`}>
            {/* Grid Background */}
            <div className="fixed inset-0 pointer-events-none" style={{
                backgroundImage: isDarkMode 
                    ? 'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)'
                    : 'linear-gradient(rgba(0,0,0,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.05) 1px, transparent 1px)',
                backgroundSize: '50px 50px'
            }} />

            <div className="max-w-6xl mx-auto space-y-8 relative z-10">
                {/* Header with theme toggle and bookmark */}
                <div className="flex justify-between items-start mb-8">
                    <div className="flex-1 text-center">
                        <h1 className="text-6xl font-bold text-red-500 mb-2">YTLoop</h1>
                        <p className={`text-lg font-medium ${isDarkMode ? 'text-white/60' : 'text-gray-600'}`}>
                            YouTube Video Looper – Loop Videos Instantly
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            onClick={handleBookmark}
                            className={`h-10 px-4 ${btnSecondaryClass}`}
                            title="Bookmark this page"
                        >
                            <Bookmark className="h-4 w-4 mr-2" />
                            Bookmark
                        </Button>
                        <Button
                            onClick={() => setIsDarkMode(!isDarkMode)}
                            className={`h-10 w-10 rounded-full ${btnSecondaryClass}`}
                            size="icon"
                        >
                            {isDarkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                        </Button>
                    </div>
                </div>

                <div>
                    <label className={`block text-sm mb-2 ${isDarkMode ? 'text-white/70' : 'text-gray-700'}`}>
                        Please paste YouTube URL
                    </label>
                    <Input
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=..."
                        className={`h-12 ${inputClass}`}
                    />
                </div>

                {videoId && (
                    <>
                        <div className={`w-full aspect-video ${isDarkMode ? 'bg-neutral-900' : 'bg-gray-200'} rounded-lg overflow-hidden ${
                            isLooping ? 'ring-4 ring-red-500' : ''
                        }`}>
                            <div ref={containerRef} className="w-full h-full" />
                        </div>

                        {duration > 0 && (
                            <>
                                {/* Styled Control Panel */}
                                <div className="bg-[#3a3a3a] rounded-2xl p-4 md:p-8 space-y-6 md:space-y-8">
                                    {/* Current Time Display */}
                                    <div className="text-center">
                                        <div className="text-white text-base md:text-xl font-mono mb-4 md:mb-6">
                                            Current Time {formatTime(currentTime)} / {formatTime(duration)}
                                        </div>
                                        
                                        {/* Timeline with Loop Points */}
                                        <div className="relative px-2 md:px-4">
                                            <div className="flex justify-between mb-2 px-2">
                                                <span className="text-green-400 font-mono text-sm">{formatTime(startTime)}</span>
                                                <span className="text-red-400 font-mono text-sm">{formatTime(endTime)}</span>
                                            </div>
                                            
                                            {/* Combined Timeline */}
                                            <div className="relative h-3 bg-gray-600 rounded-full overflow-visible">
                                                {/* Progress bar */}
                                                <div 
                                                    className="absolute h-full bg-gray-300 rounded-full transition-all duration-100"
                                                    style={{ width: `${(currentTime / duration) * 100}%` }}
                                                />
                                                
                                                {/* Start marker */}
                                                <div 
                                                    className="absolute top-1/2 -translate-y-1/2 w-5 h-5 bg-green-500 rounded-full border-2 border-white cursor-pointer z-10 shadow-lg"
                                                    style={{ left: `${(startTime / duration) * 100}%`, marginLeft: '-10px' }}
                                                    onMouseDown={(e) => {
                                                        e.preventDefault();
                                                        const parent = e.currentTarget.parentElement;
                                                        const handleMouseMove = (moveEvent) => {
                                                            const rect = parent.getBoundingClientRect();
                                                            const x = Math.max(0, Math.min(moveEvent.clientX - rect.left, rect.width));
                                                            const newTime = (x / rect.width) * duration;
                                                            if (newTime < endTime) setStartTime(Math.floor(newTime));
                                                        };
                                                        const handleMouseUp = () => {
                                                            document.removeEventListener('mousemove', handleMouseMove);
                                                            document.removeEventListener('mouseup', handleMouseUp);
                                                        };
                                                        document.addEventListener('mousemove', handleMouseMove);
                                                        document.addEventListener('mouseup', handleMouseUp);
                                                    }}
                                                />
                                                
                                                {/* End marker */}
                                                <div 
                                                    className="absolute top-1/2 -translate-y-1/2 w-5 h-5 bg-red-500 rounded-full border-2 border-white cursor-pointer z-10 shadow-lg"
                                                    style={{ left: `${(endTime / duration) * 100}%`, marginLeft: '-10px' }}
                                                    onMouseDown={(e) => {
                                                        e.preventDefault();
                                                        const parent = e.currentTarget.parentElement;
                                                        const handleMouseMove = (moveEvent) => {
                                                            const rect = parent.getBoundingClientRect();
                                                            const x = Math.max(0, Math.min(moveEvent.clientX - rect.left, rect.width));
                                                            const newTime = (x / rect.width) * duration;
                                                            if (newTime > startTime) setEndTime(Math.floor(newTime));
                                                        };
                                                        const handleMouseUp = () => {
                                                            document.removeEventListener('mousemove', handleMouseMove);
                                                            document.removeEventListener('mouseup', handleMouseUp);
                                                        };
                                                        document.addEventListener('mousemove', handleMouseMove);
                                                        document.addEventListener('mouseup', handleMouseUp);
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Control Buttons */}
                                    <div className="grid grid-cols-3 gap-3 md:gap-6 px-2 md:px-12">
                                        <button
                                            onClick={handlePlayPause}
                                            className="bg-gray-300 hover:bg-gray-200 text-gray-800 font-medium text-sm md:text-lg py-3 md:py-4 px-3 md:px-6 rounded-lg transition-colors flex items-center justify-center gap-1 md:gap-2"
                                        >
                                            {isPlaying ? (
                                                <>
                                                    <Pause className="h-4 w-4 md:h-5 md:w-5" />
                                                    <span className="hidden sm:inline">Pause</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Play className="h-4 w-4 md:h-5 md:w-5" />
                                                    <span className="hidden sm:inline">Play</span>
                                                </>
                                            )}
                                        </button>
                                        <button
                                            onClick={handleToggleLoop}
                                            className={`${
                                                isLooping 
                                                    ? 'bg-red-500 hover:bg-red-600 text-white' 
                                                    : 'bg-gray-300 hover:bg-gray-200 text-gray-800'
                                            } font-medium text-sm md:text-lg py-3 md:py-4 px-3 md:px-6 rounded-lg transition-colors`}
                                        >
                                            <span className="hidden sm:inline">{isLooping ? 'Stop Loop' : 'Start Loop'}</span>
                                            <span className="sm:hidden">{isLooping ? 'Stop' : 'Loop'}</span>
                                        </button>
                                        <button
                                            onClick={handleReset}
                                            className="bg-gray-300 hover:bg-gray-200 text-gray-800 font-medium text-sm md:text-lg py-3 md:py-4 px-3 md:px-6 rounded-lg transition-colors flex items-center justify-center gap-1 md:gap-2"
                                        >
                                            <RotateCcw className="h-4 w-4 md:h-5 md:w-5" />
                                            <span className="hidden sm:inline">Reset</span>
                                        </button>
                                    </div>
                                </div>


                            </>
                        )}
                    </>
                )}

                {/* SEO Content Sections */}
                <div className="space-y-12" style={{ marginTop: '7cm' }}>
                    {/* Main H1 */}
                    <h1 className="text-4xl md:text-5xl font-bold text-center">
                        Repeat YouTube Video in AB Loop
                    </h1>

                    {/* What is YTLoop */}
                    <section className={`${cardClass} rounded-lg p-8`}>
                        <h2 className="text-3xl font-bold mb-4 text-red-500">What is YTLoop?</h2>
                        <p className="text-lg leading-relaxed">
                            YTLoop is a free, easy-to-use YouTube video looper that lets you repeat any section of a video instantly. 
                            Whether you're learning guitar, studying dance moves, mastering a language, or analyzing sports techniques, 
                            YTLoop helps you focus on the exact moments that matter. Simply paste a YouTube URL, set your start and end points, 
                            and click loop – no downloads, no sign-ups, just instant AB repeat functionality right in your browser.
                        </p>
                    </section>

                    {/* Features */}
                    <section className={`${cardClass} rounded-lg p-8`}>
                        <h2 className="text-3xl font-bold mb-6 text-red-500">Features</h2>
                        <div className="grid md:grid-cols-2 gap-6">
                            <div>
                                <h3 className="text-xl font-semibold mb-2">🔄 Instant AB Loop</h3>
                                <p>Set precise start and end points to loop any video section continuously.</p>
                            </div>
                            <div>
                                <h3 className="text-xl font-semibold mb-2">⚡ Auto-Load & Play</h3>
                                <p>Videos load and play automatically when you paste a YouTube URL.</p>
                            </div>
                            <div>
                                <h3 className="text-xl font-semibold mb-2">⏱️ Real-Time Timeline</h3>
                                <p>Track video progress with a live timeline showing mm:ss format.</p>
                            </div>
                            <div>
                                <h3 className="text-xl font-semibold mb-2">🎯 Precision Controls</h3>
                                <p>Fine-tune loop points with second-by-second accuracy.</p>
                            </div>
                            <div>
                                <h3 className="text-xl font-semibold mb-2">🌓 Dark/Light Mode</h3>
                                <p>Switch themes for comfortable viewing in any environment.</p>
                            </div>
                            <div>
                                <h3 className="text-xl font-semibold mb-2">📱 Fully Responsive</h3>
                                <p>Works seamlessly on desktop, tablet, and mobile devices.</p>
                            </div>
                        </div>
                    </section>

                    {/* Usage Guide */}
                    <section className={`${cardClass} rounded-lg p-8`}>
                        <h2 className="text-3xl font-bold mb-6 text-red-500">How to Use YTLoop</h2>
                        <ol className="space-y-4">
                            <li className="flex gap-4">
                                <span className="text-2xl font-bold text-red-500">1.</span>
                                <div>
                                    <strong className="text-lg">Paste YouTube URL</strong>
                                    <p className={isDarkMode ? 'text-white/70' : 'text-gray-600'}>
                                        Copy any YouTube video link and paste it in the input field. The video loads and plays automatically.
                                    </p>
                                </div>
                            </li>
                            <li className="flex gap-4">
                                <span className="text-2xl font-bold text-red-500">2.</span>
                                <div>
                                    <strong className="text-lg">Set Loop Points</strong>
                                    <p className={isDarkMode ? 'text-white/70' : 'text-gray-600'}>
                                        Drag the green and red markers on the timeline to define your loop section.
                                    </p>
                                </div>
                            </li>
                            <li className="flex gap-4">
                                <span className="text-2xl font-bold text-red-500">3.</span>
                                <div>
                                    <strong className="text-lg">Start Looping</strong>
                                    <p className={isDarkMode ? 'text-white/70' : 'text-gray-600'}>
                                        Click the START LOOP button to continuously repeat your selected section.
                                    </p>
                                </div>
                            </li>
                            <li className="flex gap-4">
                                <span className="text-2xl font-bold text-red-500">4.</span>
                                <div>
                                    <strong className="text-lg">Control Playback</strong>
                                    <p className={isDarkMode ? 'text-white/70' : 'text-gray-600'}>
                                        Use Play/Pause to control the video, or click Reset to start over with full video duration.
                                    </p>
                                </div>
                            </li>
                        </ol>
                    </section>

                    {/* Keyboard Shortcuts */}
                    <section className={`${cardClass} rounded-lg p-6 md:p-8`}>
                        <h2 className="text-2xl md:text-3xl font-bold mb-6 text-red-500">Keyboard Shortcuts</h2>
                        <div className="grid sm:grid-cols-2 gap-3 md:gap-4">
                            <div className="flex items-center gap-3 md:gap-4">
                                <kbd className={`px-2 md:px-3 py-1.5 md:py-2 rounded-lg font-mono text-xs md:text-sm whitespace-nowrap ${isDarkMode ? 'bg-neutral-800 border border-neutral-700' : 'bg-gray-200 border border-gray-300'}`}>
                                    Spacebar
                                </kbd>
                                <span className="text-sm md:text-base">Play / Pause the video</span>
                            </div>

                            <div className="flex items-center gap-3 md:gap-4">
                                <kbd className={`px-2 md:px-3 py-1.5 md:py-2 rounded-lg font-mono text-xs md:text-sm whitespace-nowrap ${isDarkMode ? 'bg-neutral-800 border border-neutral-700' : 'bg-gray-200 border border-gray-300'}`}>
                                    R
                                </kbd>
                                <span className="text-sm md:text-base">Reset the loop points</span>
                            </div>
                            <div className="flex items-center gap-3 md:gap-4">
                                <kbd className={`px-2 md:px-3 py-1.5 md:py-2 rounded-lg font-mono text-xs md:text-sm whitespace-nowrap ${isDarkMode ? 'bg-neutral-800 border border-neutral-700' : 'bg-gray-200 border border-gray-300'}`}>
                                    Left Arrow
                                </kbd>
                                <span className="text-sm md:text-base">Seek backward by 5 seconds</span>
                            </div>
                            <div className="flex items-center gap-3 md:gap-4">
                                <kbd className={`px-2 md:px-3 py-1.5 md:py-2 rounded-lg font-mono text-xs md:text-sm whitespace-nowrap ${isDarkMode ? 'bg-neutral-800 border border-neutral-700' : 'bg-gray-200 border border-gray-300'}`}>
                                    Right Arrow
                                </kbd>
                                <span className="text-sm md:text-base">Seek forward by 5 seconds</span>
                            </div>
                            <div className="flex items-center gap-3 md:gap-4">
                                <kbd className={`px-2 md:px-3 py-1.5 md:py-2 rounded-lg font-mono text-xs md:text-sm whitespace-nowrap ${isDarkMode ? 'bg-neutral-800 border border-neutral-700' : 'bg-gray-200 border border-gray-300'}`}>
                                    Up Arrow
                                </kbd>
                                <span className="text-sm md:text-base">Increase volume</span>
                            </div>
                            <div className="flex items-center gap-3 md:gap-4">
                                <kbd className={`px-2 md:px-3 py-1.5 md:py-2 rounded-lg font-mono text-xs md:text-sm whitespace-nowrap ${isDarkMode ? 'bg-neutral-800 border border-neutral-700' : 'bg-gray-200 border border-gray-300'}`}>
                                    Down Arrow
                                </kbd>
                                <span className="text-sm md:text-base">Decrease volume</span>
                            </div>
                            <div className="flex items-center gap-3 md:gap-4">
                                <kbd className={`px-2 md:px-3 py-1.5 md:py-2 rounded-lg font-mono text-xs md:text-sm whitespace-nowrap ${isDarkMode ? 'bg-neutral-800 border border-neutral-700' : 'bg-gray-200 border border-gray-300'}`}>
                                    M
                                </kbd>
                                <span className="text-sm md:text-base">Mute / Unmute audio</span>
                            </div>
                        </div>
                    </section>
                </div>

                {/* Footer */}
                <footer className={`text-center py-8 mt-16 border-t ${isDarkMode ? 'border-neutral-800' : 'border-gray-200'}`}>
                    <p className={`text-sm ${isDarkMode ? 'text-white/60' : 'text-gray-600'}`}>
                        Created with love by B
                    </p>
                    <p className={`text-xs mt-2 ${isDarkMode ? 'text-white/40' : 'text-gray-500'}`}>
                        @YTLoop 2025. All rights reserved
                    </p>
                </footer>
            </div>
        </div>
    );
}