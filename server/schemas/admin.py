import datetime as dt
from typing import List
from pydantic import BaseModel, Field


class Period(BaseModel):
    before: dt.datetime
    after: dt.datetime


class DailyStatPoint(BaseModel):
    """Агрегированные метрики активности за один календарный день"""
    date: dt.date
    messages: int = Field(ge=0)
    posts: int = Field(ge=0)
    users: int = Field(ge=0)


class DashboardTotals(BaseModel):
    """Итоговые показатели за выбранный период"""
    messages_count: int = Field(ge=0)
    posts_count: int = Field(ge=0)
    new_users_count: int = Field(ge=0)
    total_users_count: int = Field(ge=0)
    active_chats_count: int = Field(ge=0)
    avg_messages_per_day: float = Field(ge=0)
    avg_posts_per_day: float = Field(ge=0)


class DashboardStatistics(BaseModel):
    """Ответ админ-дашборда: период, сводка и дневной ряд для графиков"""
    date_from: dt.datetime
    date_to: dt.datetime
    totals: DashboardTotals
    daily: List[DailyStatPoint]