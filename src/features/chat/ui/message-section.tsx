import { DeletedMessage } from './message-actions';
import { useEffect, useRef } from 'react';

import ChatDateDivider from './chat-date-divider';
import { HairConsultationChatMessageTypeEnum } from '../type/hair-consultation-chat-message-type';
import MyMessage from './my-message';
import OtherMessage from './other-message';
import SystemMessage from './system-message';
import type { UserHairConsultationChatChannelType } from '../type/user-hair-consultation-chat-channel-type';
import { shouldShowDateDivider } from '../lib/should-show-date-divider';
import { useAuthContext } from '@/features/auth/context/auth-context';
import { useHairConsultationChatChannelStore } from '../store/hair-consultation-chat-channel-store';
import { useHairConsultationChatMessageStore } from '../store/hair-consultation-chat-message-store';

type MessageSectionProps = {
  userChannel: UserHairConsultationChatChannelType;
};

export default function MessageSection({ userChannel }: MessageSectionProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { messages, loading } = useHairConsultationChatMessageStore((state) => ({
    messages: state.messages,
    loading: state.loading,
  }));

  const { user } = useAuthContext();
  const userId = user.id.toString();

  const { markChannelMessagesRead, subscribeToOtherUser } = useHairConsultationChatChannelStore(
    (state) => ({
      markChannelMessagesRead: state.markChannelMessagesRead,
      subscribeToOtherUser: state.subscribeToOtherUser,
    }),
  );

  useEffect(() => {
    if (!userChannel.channelId || !userChannel.otherUser?.id) return;

    const unsubscribe = subscribeToOtherUser(
      userChannel.channelId,
      userChannel.otherUser.id.toString(),
    );

    return () => {
      unsubscribe();
    };
  }, [subscribeToOtherUser, userChannel.channelId, userChannel.otherUser.id]);

  useEffect(() => {
    if (!userChannel.channelId || !userId || loading) return;
    // 앱이 백그라운드인 동안 도착한 메시지는 사용자가 보지 않았으므로 읽음으로
    // 기록하지 않는다. 화면이 다시 보이면 아래 visibilitychange에서 기록한다.
    if (document.visibilityState !== 'visible') return;

    void markChannelMessagesRead(userChannel.channelId, userId);
  }, [userChannel.channelId, userId, messages.length, loading, markChannelMessagesRead]);

  useEffect(() => {
    if (!userChannel?.channelId || !userId) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void markChannelMessagesRead(userChannel.channelId, userId);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [markChannelMessagesRead, userChannel.channelId, userId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // 채팅방 첫 접속시 스크롤 아래로
  useEffect(() => {
    if (!loading) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'instant' });
    }
  }, [loading]);

  // 새 메시지가 올 때마다 스크롤 아래로
  useEffect(() => {
    scrollToBottom();
  }, [messages.length]);

  return (
    <div className="flex flex-col overflow-y-auto scrollbar-hide p-5 gap-6 h-full">
      {messages.map((message, index) => {
        const previousMessage = index > 0 ? messages[index - 1] : null;
        const showDateDivider = shouldShowDateDivider(
          message.createdAt,
          previousMessage?.createdAt,
        );

        return (
          <div key={message.id} className="flex flex-col gap-6">
            {showDateDivider && message.createdAt && 'toDate' in message.createdAt && (
              <ChatDateDivider date={message.createdAt} />
            )}

            {message.deletedAt ? (
              <DeletedMessage />
            ) : message.messageType === HairConsultationChatMessageTypeEnum.SYSTEM ? (
              <SystemMessage message={message} />
            ) : message.senderId === userId ? (
              <MyMessage channelId={userChannel.channelId} userId={userId} message={message} />
            ) : (
              <OtherMessage
                channelId={userChannel.channelId}
                userId={userId}
                message={message}
                otherUser={userChannel.otherUser}
              />
            )}
          </div>
        );
      })}
      <div ref={messagesEndRef} /> {/* 스크롤 위치 지정을 위한 요소 */}
    </div>
  );
}
