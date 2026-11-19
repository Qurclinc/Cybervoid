"""
Перечисляемые типы данных чтобы избавиться от "магических" цифр в коде и не городить их на уровне БД
"""

from .chat import ChatType
from .member import ChatMemberRole
from .privacy import StatusPrivacy, MessagePrivacy
from .friendship import FriendshipStatus
from .role import Role