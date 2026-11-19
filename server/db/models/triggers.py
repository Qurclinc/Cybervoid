"""Триггеры для автоматических миграций
"""

from alembic_utils.pg_function import PGFunction
from alembic_utils.pg_trigger import PGTrigger

# Лайки
update_likes_func = PGFunction(
    schema="public",
    signature="update_likes_count()",
    definition="""RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE posts SET likes_count = likes_count + 1 WHERE id = NEW.post_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE posts SET likes_count = likes_count - 1 WHERE id = OLD.post_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
    """
)

update_likes_trigger = PGTrigger(
    schema="public",
    signature="trg_update_likes_count",
    on_entity="public.post_likes",
    is_constraint=False,
    definition="""AFTER INSERT OR DELETE ON public.post_likes
FOR EACH ROW EXECUTE FUNCTION public.update_likes_count()
    """
)

# Комментраии
update_comments_func = PGFunction(
    schema="public",
    signature="update_comments_count()",
    definition="""RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE posts SET comments_count = comments_count + 1 WHERE id = NEW.post_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE posts SET comments_count = comments_count - 1 WHERE id = OLD.post_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
    """
)

update_comments_trigger = PGTrigger(
    schema="public",
    signature="trg_update_comments_count",
    on_entity="public.comments",
    is_constraint=False,
    definition="""AFTER INSERT OR DELETE ON public.comments
FOR EACH ROW EXECUTE FUNCTION public.update_comments_count()
    """
)