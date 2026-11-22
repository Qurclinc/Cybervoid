"""
Схемы Pydantic для удобного взаимодействия и передачи параметров
"""

from .admin import Period, DailyStatPoint, DashboardTotals, DashboardStatistics
from .user import (
    UserCreate, UserPublic, UserPublicShort, UserUpdate, UserChangeRole,
    UserRegister, UserLogin, UserAccountStatus, UserUpdateAvatar
)
from .chat import ChatCreate, ChatPublic, ChatUpdate, ChatCreatePublic
from .chat_member import (
    ChatMemberCreate, ChatMemberPublic, ChatMemberUpdate, ChatMemberRemove,
    ChatMemberBase
)
from .message import (
    MessageCreate, MessagePublic, MessageUpdate, MessageCreatePublic, MessagePagination,
    MessageAccess
)
from .block import BlockCreate, BlockPublic
from .friendship import FriendshipCreate, FriendshipPublic, FriendshipUpdate, FriendRequestsPublic
from .post import PostCreate, PostPublic, PostUpdate, PostCreatePublic
from .comment import CommentCreatePublic, CommentCreate, CommentUpdate, CommentPublic
from .attachments import AttachmentCreate, AttachmentPublic