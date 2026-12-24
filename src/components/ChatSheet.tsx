import { useState, useEffect, useRef } from 'react';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/contexts/AuthContext";
import { connectSocket } from "@/lib/socket";
import { MessageSquare, Send, Image as ImageIcon, X, Loader2, Mic, StopCircle, Play, Pause, MoreVertical, Trash2, Check, Camera, Smartphone, Download } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

import { useToast } from "@/components/ui/use-toast";
import { API_BASE_URL } from '@/config';
import { formatDateTime, patientCode } from '@/lib/vitals';

interface Message {
    message_id: number;
    icu_id?: number;
    sender_id: number;
    content: string;
    message_type: 'text' | 'image' | 'audio';
    image_url: string | null;
    sender_name: string;
    sender_role: string;
    created_at: string;
}

interface ChatSheetProps {
    patientContext?: {
        id: number | string;
        name: string;
        age: number;
        diagnosis: string;
        icuId: number;
    };
    customButton?: React.ReactNode;
}

export const ChatView = ({ patientContext, inSheet = false }: { patientContext?: ChatSheetProps['patientContext']; inSheet?: boolean }) => {
    const { user, token, logout } = useAuth();
    const { toast } = useToast();
    const [messages, setMessages] = useState<Message[]>([]);
    const [newMessage, setNewMessage] = useState("");
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const socketRef = useRef<any>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recognitionRef = useRef<any>(null);

    // Camera State
    const [isCameraOpen, setIsCameraOpen] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [stream, setStream] = useState<MediaStream | null>(null);

    useEffect(() => {
        if (!user) return;

        // Connect to Socket.io
        socketRef.current = connectSocket(token, logout);

        socketRef.current.on('connect', () => {
            if (patientContext?.id) {
                socketRef.current.emit('join-patient', patientContext.id);
            } else {
                const filterIcuId = user.icu_id;
                if (filterIcuId) {
                    socketRef.current.emit('join-icu', filterIcuId);
                } else {
                    socketRef.current.emit('join-hospital', user.hospital_id);
                }
            }
        });

        socketRef.current.on('receive-message', (message: Message) => {
            setMessages((prev) => [...prev, message]);
        });

        fetchMessages();

        return () => {
            socketRef.current?.disconnect();
        };
    }, [user, token, patientContext?.icuId]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: 'smooth'
            });
        }
    }, [messages]);

    const fetchMessages = async () => {
        setLoading(true);
        try {
            const patientId = patientContext?.id;
            const icuId = patientContext?.icuId || user?.icu_id;

            let url = `${API_BASE_URL}/api/messages/${user?.hospital_id}`;
            const params = new URLSearchParams();

            if (patientId) params.append('patient_id', patientId.toString());
            else if (icuId) params.append('icu_id', icuId.toString());

            const queryString = params.toString();
            if (queryString) url += `?${queryString}`;

            const response = await fetch(url, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (response.ok) {
                const data = await response.json();
                setMessages(data);
            }
        } catch (error) {
            console.error("Failed to fetch messages", error);
        } finally {
            setLoading(false);
        }
    };

    const clearChat = async () => {
        if (!confirm("Are you sure you want to clear this chat? This cannot be undone.")) return;

        try {
            const url = `${API_BASE_URL}/api/messages/${user?.hospital_id}`;
            const params = new URLSearchParams();
            if (patientContext?.id) params.append('patient_id', patientContext.id.toString());
            else if (patientContext?.icuId) params.append('icu_id', patientContext.icuId.toString());
            else if (user?.icu_id) params.append('icu_id', user.icu_id.toString());

            // If we are in a patient context, we definitely want to delete by patient_id
            // But the current implementation of fetchMessages adds constraints.
            // We need to match those constraints for the DELETE request.

            const queryString = params.toString();
            const deleteUrl = `${url}?${queryString}`;

            const response = await fetch(deleteUrl, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                setMessages([]);
                toast({ title: "Chat Cleared", description: "Messages have been removed." });
            } else {
                toast({ variant: "destructive", title: "Error", description: "Failed to clear chat." });
            }
        } catch (error) {
            console.error("Failed to clear chat", error);
            toast({ variant: "destructive", title: "Error", description: "Failed to clear chat." });
        }
    };

    const handleSendMessage = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if ((!newMessage.trim() && !selectedImage && !audioBlob) || !user) return;

        let finalAudioUrl = null;
        if (audioBlob) {
            // Upload audio
            const reader = new FileReader();
            finalAudioUrl = await new Promise<string>((resolve) => {
                reader.onloadend = async () => {
                    const base64String = reader.result as string;
                    try {
                        const response = await fetch(`${API_BASE_URL}/api/messages/upload`, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${token}`
                            },
                            body: JSON.stringify({ image: base64String })
                        });
                        if (response.ok) {
                            const data = await response.json();
                            resolve(data.url);
                        } else {
                            resolve(null as any);
                        }
                    } catch {
                        resolve(null as any);
                    }
                };
                reader.readAsDataURL(audioBlob);
            });
        }

        const messageData = {
            hospital_id: user.hospital_id,
            icu_id: patientContext?.icuId || user.icu_id,
            patient_id: patientContext?.id || null,
            sender_id: user.doctor_id,
            content: newMessage.trim(),
            message_type: finalAudioUrl ? 'audio' : (selectedImage ? 'image' : 'text'),
            image_url: finalAudioUrl || selectedImage,
        };

        socketRef.current.emit('send-message', messageData);
        setNewMessage("");
        setSelectedImage(null);
        setAudioBlob(null);
        setAudioUrl(null);
    };

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

            // Audio Recording
            const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
            mediaRecorderRef.current = mediaRecorder;
            const chunks: BlobPart[] = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunks.push(e.data);
            };

            mediaRecorder.onstop = () => {
                const blob = new Blob(chunks, { type: 'audio/webm' });
                setAudioBlob(blob);
                setAudioUrl(URL.createObjectURL(blob));
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();

            // Speech to Text
            if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
                // @ts-ignore
                const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
                const recognition = new SpeechRecognition();
                recognition.continuous = true;
                recognition.interimResults = true;
                recognition.lang = 'en-US';

                recognition.onresult = (event: any) => {
                    let transcript = '';
                    for (let i = event.resultIndex; i < event.results.length; ++i) {
                        transcript += event.results[i][0].transcript;
                    }
                    if (transcript) {
                        // Append to existing text if needed, or just set it? 
                        // To avoid overwriting manual typing, we might need a more complex merge, 
                        // but simple appending for now is safer.
                        setNewMessage((prev) => {
                            // Only append the new part? 
                            // Actually, continuous recognition returns the *session* results.
                            // Simplified: Just set the input to what we hear (+ prev if we want to be fancy, but let's reset for now or just append)
                            // Better: Current input + space + new transcript? 
                            // The 'interim' results fire constantly. Let's just use the final result or update live.
                            return prev + (prev && !prev.endsWith(' ') ? ' ' : '') + transcript;
                        });
                        // NOTE: This basic implementation might duplicate text if "continuous" fires multiple finals. 
                        // For a robust implementation, we'd track the 'session start' text.
                        // Let's rely on the user stopping talking to finalize.
                        // ACTUALLY: `setNewMessage` inside `onresult` with `continuous=true` and `prev` is tricky.
                        // Let's use `onresult` to just SET the text if we assume the user is dictating the whole message.
                        // OR: We only add the *new* segment.
                    }
                };

                // Let's use a simpler non-continuous approach for stability if they pause?
                // No, continuous is better for long sentences.
                // We'll just handle it simply:
                // We won't merge automatically to avoid infinite loops/duplication.
                // We will store the "start text" in a ref?
            }

            // Simple STT for Demo: Single sentence
            if ('webkitSpeechRecognition' in window) {
                // @ts-ignore
                const recognition = new window.webkitSpeechRecognition();
                recognitionRef.current = recognition;
                recognition.continuous = true;
                recognition.interimResults = true;

                let finalString = newMessage; // Start with current text

                recognition.onresult = (event: any) => {
                    let validTranscript = '';
                    for (let i = event.resultIndex; i < event.results.length; ++i) {
                        if (event.results[i].isFinal) {
                            validTranscript += event.results[i][0].transcript;
                        }
                    }
                    if (validTranscript) {
                        setNewMessage(prev => prev + " " + validTranscript);
                    }
                };
                recognition.start();
            }

            setIsRecording(true);
        } catch (err) {
            console.error("Error accessing microphone:", err);
            toast({
                variant: 'destructive',
                title: "Microphone Error",
                description: "Could not access microphone."
            });
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }
        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }
        setIsRecording(false);
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        processFile(file);
    };

    const processFile = (file: File) => {
        if (file.size > 5 * 1024 * 1024) {
            toast({ variant: "destructive", title: "File too large", description: "Max size is 5MB" });
            return;
        }
        setUploading(true);
        const reader = new FileReader();
        reader.onloadend = async () => {
            const base64String = reader.result as string;
            uploadImage(base64String);
        };
        reader.readAsDataURL(file);
    };

    const uploadImage = async (base64String: string) => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/messages/upload`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ image: base64String })
            });

            if (response.ok) {
                const data = await response.json();
                setSelectedImage(data.url);
                setIsCameraOpen(false); // Close camera if open
                stopCamera();
            }
        } catch (error) {
            console.error("Upload failed", error);
            toast({ variant: "destructive", title: "Upload Failed" });
        } finally {
            setUploading(false);
        }
    };

    // Camera Functions
    const startCamera = async () => {
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true });
            setStream(mediaStream);
            setIsCameraOpen(true);
            // Wait for modal to open and ref to populate
            setTimeout(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = mediaStream;
                }
            }, 100);
        } catch (err) {
            console.error("Camera Error:", err);
            toast({ variant: "destructive", title: "Camera Error", description: "Could not access camera." });
        }
    };

    const stopCamera = () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
        setIsCameraOpen(false);
    };

    const capturePhoto = () => {
        if (videoRef.current && canvasRef.current) {
            const context = canvasRef.current.getContext('2d');
            if (context) {
                // Set canvas dimensions to match video
                canvasRef.current.width = videoRef.current.videoWidth;
                canvasRef.current.height = videoRef.current.videoHeight;
                context.drawImage(videoRef.current, 0, 0);

                const dataUrl = canvasRef.current.toDataURL('image/jpeg');
                uploadImage(dataUrl);
            }
        }
    };

    const downloadImage = (url: string, filename: string = 'image.jpg') => {
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="flex h-full flex-col overflow-hidden rounded-lg border bg-card">
            <div className={`flex items-center justify-between gap-3 border-b px-4 py-3 ${inSheet ? 'pr-12' : ''}`}>
                <div className="min-w-0">
                    <h2 className="text-base font-semibold">Team chat</h2>
                    {patientContext && (
                        <p className="truncate text-xs text-muted-foreground">
                            {patientContext.name} · {patientCode(patientContext.id)}
                        </p>
                    )}
                </div>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Chat options">
                            <MoreVertical className="h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={clearChat} className="text-destructive focus:bg-destructive/10 focus:text-destructive">
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete chat history
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <ScrollArea className="relative flex-1 bg-muted p-4" ref={scrollRef}>
                {loading ? (
                    <div className="flex h-full min-h-[240px] items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <div className="space-y-2 pb-4">
                        {messages.length === 0 && (
                            <p className="py-12 text-center text-sm text-muted-foreground">No messages yet.</p>
                        )}
                        {messages.map((msg, idx) => {
                            const isMe = msg.sender_id === user?.doctor_id;
                            const showTail = idx === 0 || messages[idx - 1].sender_id !== msg.sender_id;

                            return (
                                <div key={idx} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} ${showTail ? 'mt-2' : 'mt-0.5'}`}>
                                    {!isMe && showTail && (
                                        <span className="mb-0.5 px-1 text-xs font-medium text-muted-foreground">
                                            {msg.sender_name}
                                        </span>
                                    )}

                                    <div className={`group relative max-w-[75%] rounded-lg border px-3 py-1.5 text-sm ${isMe ? 'border-primary/20 bg-accent' : 'bg-card'}`}>
                                        {msg.message_type === 'image' && msg.image_url && (
                                            <div className="mb-1 mt-1 overflow-hidden rounded-lg group/img relative">
                                                <img src={msg.image_url} alt="Shared" className="max-w-full h-auto object-cover" />
                                                <Button
                                                    size="icon"
                                                    variant="secondary"
                                                    className="absolute top-2 right-2 h-8 w-8 rounded-full opacity-0 group-hover/img:opacity-100 transition-opacity shadow-md"
                                                    onClick={() => downloadImage(msg.image_url!, `chat_image_${idx}.jpg`)}
                                                >
                                                    <Download className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        )}
                                        {msg.message_type === 'audio' && msg.image_url && (
                                            <div className="mb-1 mt-1 flex items-center gap-2 pr-2">
                                                <audio controls src={msg.image_url} className="h-8 w-[200px]" />
                                            </div>
                                        )}

                                        <div className="flex flex-wrap items-end gap-x-2 relative z-10">
                                            {msg.content && <span className="leading-relaxed whitespace-pre-wrap">{msg.content}</span>}
                                            <span className="ml-auto self-end text-[11px] text-muted-foreground">
                                                {formatDateTime(msg.created_at)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </ScrollArea>

            <div className="space-y-3 border-t p-3">
                {selectedImage && (
                    <div className="relative inline-block">
                        <img src={selectedImage} alt="Preview" className="h-20 w-auto rounded-md border" />
                        <button
                            onClick={() => setSelectedImage(null)}
                            className="absolute -right-2 -top-2 rounded-full bg-destructive p-1 text-destructive-foreground hover:bg-destructive/90"
                            title="Remove image"
                        >
                            <X className="w-3 h-3" />
                        </button>
                    </div>
                )}
                {audioUrl && (
                    <div className="relative inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2">
                        <audio controls src={audioUrl} className="h-6 w-32" />
                        <button
                            onClick={() => { setAudioBlob(null); setAudioUrl(null); }}
                            className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                            title="Remove recording"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                <form className="flex items-center gap-2" onSubmit={handleSendMessage}>
                    <input
                        type="file"
                        className="hidden"
                        ref={fileInputRef}
                        accept="image/*"
                        onChange={handleImageUpload}
                    />

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="text-muted-foreground"
                                disabled={uploading || isRecording}
                                title="Attach image" aria-label="Attach image"
                            >
                                {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImageIcon className="w-5 h-5" />}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" side="top">
                            <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                                <Smartphone className="w-4 h-4 mr-2" />
                                From this device
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={startCamera}>
                                <Camera className="w-4 h-4 mr-2" />
                                Take photo
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <Button
                        type="button"
                        variant={isRecording ? "destructive" : "ghost"}
                        size="icon"
                        className={isRecording ? '' : 'text-muted-foreground'}
                        onClick={isRecording ? stopRecording : startRecording}
                        title={isRecording ? "Stop recording" : "Voice message or dictation"}
                        aria-label={isRecording ? "Stop recording" : "Voice message or dictation"}
                    >
                        {isRecording ? <StopCircle className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    </Button>
                    <Input
                        placeholder="Type a message..."
                        className="flex-1"
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                    />
                    <Button
                        type="submit"
                        size="icon"
                        disabled={(!newMessage.trim() && !selectedImage && !audioBlob) || uploading || isRecording}
                        title="Send message"
                        aria-label="Send message"
                    >
                        <Send className="w-5 h-5" />
                    </Button>
                </form>
            </div>
            {/* Camera Dialog */}
            <Dialog open={isCameraOpen} onOpenChange={(open) => !open && stopCamera()}>
                <DialogContent className="border-slate-800 bg-slate-950 text-white sm:max-w-md">
                    <div className="flex flex-col items-center space-y-4">
                        <DialogTitle className="text-base">Take photo</DialogTitle>
                        <DialogDescription className="sr-only">Capture a photo to send in the chat</DialogDescription>
                        <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden border-2 border-slate-700">
                            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover"></video>
                            <canvas ref={canvasRef} className="hidden"></canvas>
                        </div>
                        <div className="flex justify-center gap-4 w-full">
                            <Button variant="outline" onClick={stopCamera} className="border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white">
                                Cancel
                            </Button>
                            <Button onClick={capturePhoto} className="bg-white px-8 text-black hover:bg-white/90">
                                <Camera className="w-4 h-4 mr-2" />
                                Capture
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
};

const ChatSheet = ({ patientContext, customButton }: ChatSheetProps) => {
    const { user, token, logout } = useAuth();
    const [unreadCount, setUnreadCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const isOpenRef = useRef(false);
    const socketRef = useRef<any>(null);

    useEffect(() => {
        isOpenRef.current = isOpen;
    }, [isOpen]);

    useEffect(() => {
        if (!user) return;

        // Initial fetch
        fetchUnreadCount();

        // Socket for live updates
        const socket = connectSocket(token, logout);
        socketRef.current = socket;

        const roomId = patientContext?.id
            ? `patient-chat-${patientContext.id}`
            : user.icu_id
                ? `icu-chat-${user.icu_id}`
                : `hospital-${user.hospital_id}`;

        socket.on('connect', () => {
            if (patientContext?.id) {
                socket.emit('join-patient', patientContext.id);
            } else if (user.icu_id) {
                socket.emit('join-icu', user.icu_id);
            } else {
                socket.emit('join-hospital', user.hospital_id);
            }
        });

        socket.on('receive-message', (message: Message) => {
            if (isOpenRef.current) {
                markAsRead();
            } else if (message.sender_id !== user?.doctor_id) {
                setUnreadCount(prev => prev + 1);
            }
        });

        socket.on('messages-read', (data: any) => {
            // Reset count if anyone marks messages as read in this context
            const isMatch = data.patientId
                ? data.patientId == patientContext?.id
                : data.icuId
                    ? (data.icuId == (patientContext?.icuId || user.icu_id) && !patientContext?.id)
                    : (!patientContext?.id && !user.icu_id);

            if (isMatch) {
                setUnreadCount(0);
            }
        });

        return () => {
            socket.disconnect();
        };
    }, [user, token, patientContext?.id]);

    const fetchUnreadCount = async () => {
        try {
            let url = `${API_BASE_URL}/api/messages/unread-count/${user?.hospital_id}`;
            const params = new URLSearchParams();
            if (patientContext?.id) params.append('patientId', patientContext.id.toString());
            else if (user?.icu_id) params.append('icuId', user.icu_id.toString());

            const queryString = params.toString();
            if (queryString) url += `?${queryString}`;

            const response = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                const data = await response.json();
                setUnreadCount(data.count);
            }
        } catch (error) {
            console.error("Failed to fetch unread count", error);
        }
    };

    const markAsRead = async () => {
        try {
            await fetch(`${API_BASE_URL}/api/messages/mark-read`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    hospitalId: user?.hospital_id,
                    icuId: patientContext?.icuId || user?.icu_id,
                    patientId: patientContext?.id
                })
            });
            setUnreadCount(0);
        } catch (error) {
            console.error("Failed to mark messages as read", error);
        }
    };

    const handleOpenChange = (open: boolean) => {
        setIsOpen(open);
        if (open) {
            markAsRead();
        }
    };

    return (
        <Sheet open={isOpen} onOpenChange={handleOpenChange}>
            <SheetTrigger asChild>
                <div className="relative">
                    {customButton ? customButton : (
                        <Button variant="outline" size="sm">
                            <MessageSquare className="mr-2 h-4 w-4" /> Team chat
                        </Button>
                    )}
                    {unreadCount > 0 && (
                        <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-semibold text-destructive-foreground ring-2 ring-card">
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </div>
            </SheetTrigger>
            <SheetContent className="w-full border-none bg-transparent p-0 sm:w-[540px] sm:max-w-[540px]">
                <SheetTitle className="sr-only">Team chat</SheetTitle>
                <SheetDescription className="sr-only">Messages between the care team</SheetDescription>
                <ChatView patientContext={patientContext} inSheet />
            </SheetContent>
        </Sheet>
    );
};

export default ChatSheet;
