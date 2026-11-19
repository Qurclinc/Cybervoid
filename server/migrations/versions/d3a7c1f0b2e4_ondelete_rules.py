"""ondelete rules: история сообщений переживает удаление аккаунта, вложения удаляются вместе с сообщением

Revision ID: d3a7c1f0b2e4
Revises: cf213e90b81c
Create Date: 2026-10-25 23:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd3a7c1f0b2e4'
down_revision: Union[str, Sequence[str], None] = 'cf213e90b81c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Вложения удаляются вместе с сообщением
    op.drop_constraint('attachments_message_id_message_created_at_fkey', 'attachments', type_='foreignkey')
    op.create_foreign_key(
        'attachments_message_id_message_created_at_fkey', 'attachments', 'messages',
        ['message_id', 'message_created_at'], ['id', 'created_at'], ondelete='CASCADE'
    )

    # Один файл в хранилище — одно вложение
    op.create_unique_constraint('uq_attachments_storage_key', 'attachments', ['storage_key'])

    # Удаление аккаунта не должно блокироваться его сообщениями, вложениями и созданными чатами
    op.alter_column('attachments', 'uploader_id', existing_type=sa.UUID(), nullable=True)
    op.drop_constraint('attachments_uploader_id_fkey', 'attachments', type_='foreignkey')
    op.create_foreign_key(
        'attachments_uploader_id_fkey', 'attachments', 'users',
        ['uploader_id'], ['id'], ondelete='SET NULL'
    )

    op.alter_column('messages', 'sender_id', existing_type=sa.UUID(), nullable=True)
    op.drop_constraint('messages_sender_id_fkey', 'messages', type_='foreignkey')
    op.create_foreign_key(
        'messages_sender_id_fkey', 'messages', 'users',
        ['sender_id'], ['id'], ondelete='SET NULL'
    )

    op.alter_column('chats', 'created_by', existing_type=sa.UUID(), nullable=True)
    op.drop_constraint('chats_created_by_fkey', 'chats', type_='foreignkey')
    op.create_foreign_key(
        'chats_created_by_fkey', 'chats', 'users',
        ['created_by'], ['id'], ondelete='SET NULL'
    )


def downgrade() -> None:
    """Downgrade schema. Записи с NULL (от удалённых аккаунтов) удаляются, иначе NOT NULL не вернуть."""
    op.execute("DELETE FROM chats WHERE created_by IS NULL")
    op.drop_constraint('chats_created_by_fkey', 'chats', type_='foreignkey')
    op.create_foreign_key(
        'chats_created_by_fkey', 'chats', 'users',
        ['created_by'], ['id'], ondelete='RESTRICT'
    )
    op.alter_column('chats', 'created_by', existing_type=sa.UUID(), nullable=False)

    op.execute("DELETE FROM attachments WHERE uploader_id IS NULL")
    op.execute("DELETE FROM attachments a USING messages m WHERE a.message_id = m.id AND m.sender_id IS NULL")
    op.execute("DELETE FROM messages WHERE sender_id IS NULL")
    op.drop_constraint('messages_sender_id_fkey', 'messages', type_='foreignkey')
    op.create_foreign_key(
        'messages_sender_id_fkey', 'messages', 'users',
        ['sender_id'], ['id'], ondelete='RESTRICT'
    )
    op.alter_column('messages', 'sender_id', existing_type=sa.UUID(), nullable=False)

    op.drop_constraint('attachments_uploader_id_fkey', 'attachments', type_='foreignkey')
    op.create_foreign_key(
        'attachments_uploader_id_fkey', 'attachments', 'users',
        ['uploader_id'], ['id'], ondelete='RESTRICT'
    )
    op.alter_column('attachments', 'uploader_id', existing_type=sa.UUID(), nullable=False)

    op.drop_constraint('uq_attachments_storage_key', 'attachments', type_='unique')

    op.drop_constraint('attachments_message_id_message_created_at_fkey', 'attachments', type_='foreignkey')
    op.create_foreign_key(
        'attachments_message_id_message_created_at_fkey', 'attachments', 'messages',
        ['message_id', 'message_created_at'], ['id', 'created_at'], ondelete='RESTRICT'
    )
