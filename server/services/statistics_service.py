import datetime as dt
from typing import Dict
from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import User, Message, Post
from core.enums import Role
from core.exceptions import NoPermission
from schemas import DailyStatPoint, DashboardTotals, DashboardStatistics

# Решил основную логику и запросы описать прямо здесь, не желая плодить новые абстракции ради абстракций


def _ensure_utc(value: dt.datetime) -> dt.datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=dt.timezone.utc)
    return value.astimezone(dt.timezone.utc)


class StatisticsService:
    """Сервис расчёта административной статистики по запросу (без WebSocket)"""

    async def get_statistics(
        self,
        requester: User,
        session: AsyncSession,
        date_from: dt.datetime | None = None,
        date_to: dt.datetime | None = None,
    ) -> DashboardStatistics:
        """Рассчитывает количество сообщений, публикаций и новых пользователей за период
        с дневной разбивкой для построения графиков.

        Аргументы:
            requester (User): Текущий пользователь (должен иметь роль ADMIN или выше)
            session (AsyncSession): Сессия БД
            date_from (dt.datetime | None): Начало периода (включительно)
            date_to (dt.datetime | None): Конец периода (включительно)

        Исключения:
            NoPermission: У пользователя недостаточно прав
            HTTPException (400): Некорректный диапазон дат
        """
        if requester.role < Role.ADMIN:
            raise NoPermission()

        now = dt.datetime.now(dt.timezone.utc)
        if date_to is None:
            end_dt = now
        else:
            end_dt = _ensure_utc(date_to)

        if date_from is None:
            start_day = (end_dt - dt.timedelta(days=29)).date()
            start_dt = dt.datetime.combine(start_day, dt.time.min, tzinfo=dt.timezone.utc)
        else:
            start_dt = _ensure_utc(date_from)

        if start_dt > end_dt:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Дата начала периода не может быть позже даты окончания",
            )

        if (end_dt.date() - start_dt.date()).days > 366:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Максимальный период выборки — 366 дней",
            )

        # Сообщения по дням
        msg_day = func.date_trunc("day", Message.created_at).label("day")
        msg_rows = (
            await session.execute(
                select(msg_day, func.count().label("cnt"))
                .where(
                    Message.created_at >= start_dt,
                    Message.created_at <= end_dt,
                    Message.deleted_at.is_(None),
                )
                .group_by(msg_day)
            )
        ).all()
        messages_by_day: Dict[dt.date, int] = {
            row.day.date(): int(row.cnt) for row in msg_rows if row.day is not None
        }

        # Публикации по дням
        post_day = func.date_trunc("day", Post.created_at).label("day")
        post_rows = (
            await session.execute(
                select(post_day, func.count().label("cnt"))
                .where(
                    Post.created_at >= start_dt,
                    Post.created_at <= end_dt,
                    Post.deleted_at.is_(None),
                )
                .group_by(post_day)
            )
        ).all()
        posts_by_day: Dict[dt.date, int] = {
            row.day.date(): int(row.cnt) for row in post_rows if row.day is not None
        }

        # Новые пользователи по дням
        user_day = func.date_trunc("day", User.created_at).label("day")
        user_rows = (
            await session.execute(
                select(user_day, func.count().label("cnt"))
                .where(
                    User.created_at >= start_dt,
                    User.created_at <= end_dt,
                )
                .group_by(user_day)
            )
        ).all()
        users_by_day: Dict[dt.date, int] = {
            row.day.date(): int(row.cnt) for row in user_rows if row.day is not None
        }

        # Общее число пользователей и активные чаты за период
        total_users_count = int(
            (await session.execute(select(func.count()).select_from(User))).scalar_one()
        )
        active_chats_count = int(
            (
                await session.execute(
                    select(func.count(func.distinct(Message.chat_id))).where(
                        Message.created_at >= start_dt,
                        Message.created_at <= end_dt,
                        Message.deleted_at.is_(None),
                    )
                )
            ).scalar_one()
        )

        # Заполняем все календарные дни периода, включая дни с нулевой активностью
        daily: list[DailyStatPoint] = []
        cursor = start_dt.date()
        end_date = end_dt.date()
        while cursor <= end_date:
            daily.append(
                DailyStatPoint(
                    date=cursor,
                    messages=messages_by_day.get(cursor, 0),
                    posts=posts_by_day.get(cursor, 0),
                    users=users_by_day.get(cursor, 0),
                )
            )
            cursor += dt.timedelta(days=1)

        days_count = max(len(daily), 1)
        messages_count = sum(p.messages for p in daily)
        posts_count = sum(p.posts for p in daily)
        new_users_count = sum(p.users for p in daily)

        totals = DashboardTotals(
            messages_count=messages_count,
            posts_count=posts_count,
            new_users_count=new_users_count,
            total_users_count=total_users_count,
            active_chats_count=active_chats_count,
            avg_messages_per_day=round(messages_count / days_count, 2),
            avg_posts_per_day=round(posts_count / days_count, 2),
        )

        return DashboardStatistics(
            date_from=start_dt,
            date_to=end_dt,
            totals=totals,
            daily=daily,
        )


statistics_service = StatisticsService()