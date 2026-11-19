from sqlalchemy import select, exc, union_all
from sqlalchemy.ext.asyncio import AsyncSession

from db.models import Role, MemberRole, ChatType, PrivacyStatus


async def init_roles(session: AsyncSession):
    res = await session.execute(union_all(select(Role), select(MemberRole)))
    if res.scalars().all():
        print("Skipping roles init")
        return
    
    for i, role_name in enumerate(["User", "Admin", "Owner"]):
        role = Role(id=i, name=role_name)
        session.add(role)
        chat_role = MemberRole(id=i, name=role_name)
        session.add(chat_role)
        
    try:
        await session.commit()
    except exc.SQLAlchemyError:
        await session.rollback()
        
        
async def init_chat_types(session: AsyncSession):
    res = await session.execute(select(ChatType).limit(1))
    if res.scalar_one_or_none():
        print("Skipping chat types init")
        return
    
    for i, chat_type in enumerate(["private", "group"]):
        type = ChatType(id=i, name=chat_type)
        session.add(type)
        
    try:
        await session.commit()
    except exc.SQLAlchemyError:
        await session.rollback()
        
        
async def init_priv_statuses(session: AsyncSession):
    res = await session.execute(select(PrivacyStatus).limit(1))
    if res.scalar_one_or_none():
        print("Skipping private status init")
        return
    
    for i, privacy in enumerate(["everyone", "friends", "nobody"]):
        status = PrivacyStatus(id=i, name=privacy)
        session.add(status)
        
    try:
        await session.commit()
    except exc.SQLAlchemyError:
        await session.rollback()
        
        
        
async def init_tables(session: AsyncSession):
    await init_roles(session)
    await init_chat_types(session)
    await init_priv_statuses(session)