import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Video, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface VideoCallOption {
    name: string;
    url: string;
}

const videoCallOptions: VideoCallOption[] = [
    {
        name: 'Google Meet',
        url: 'https://meet.google.com/new',
    },
    {
        name: 'Zoom',
        url: 'https://zoom.us/start/videomeeting',
    },
    {
        name: 'Microsoft Teams',
        url: 'https://teams.microsoft.com/l/meeting/new',
    },
    {
        name: 'Cisco Webex',
        url: 'https://www.webex.com/startmeeting.html',
    },
];

const ConnectWithPatient = () => {
    const [isOpen, setIsOpen] = useState(false);
    const { toast } = useToast();

    const handleOpenLink = (platform: string, link: string) => {
        window.open(link, '_blank', 'noopener,noreferrer');
        toast({
            title: `Opening ${platform}`,
            duration: 2000,
        });
        setIsOpen(false);
    };

    return (
        <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                    <Video className="mr-2 h-4 w-4" />
                    Video consult
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-64" align="end">
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                    Start a meeting in another app
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {videoCallOptions.map((option) => (
                    <DropdownMenuItem
                        key={option.name}
                        className="flex cursor-pointer items-center justify-between"
                        onClick={() => handleOpenLink(option.name, option.url)}
                    >
                        {option.name}
                        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export default ConnectWithPatient;
