"""
Пользовательские исключения для удобства обработки в высших слоях
"""

from fastapi import status

### Общие исключения

class AppException(Exception):
    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    detail: str = "Внутренняя ошибка сервера"

class UserException(AppException):
    pass

class ChatException(AppException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Ошибка операции с чатом"
    
class MessageException(AppException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Ошибка операции с сообщением"
    
class PostException(AppException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Ошибка операции с постом"

class NoPermission(AppException):
    status_code = status.HTTP_403_FORBIDDEN
    detail = "Нет прав на эту операцию"

class FileTooLarge(AppException):
    status_code = status.HTTP_413_CONTENT_TOO_LARGE
    detail = "Файл слишком большой"

class UnsupportedFileType(AppException):
    status_code = status.HTTP_415_UNSUPPORTED_MEDIA_TYPE
    detail = "Неподдерживаемый тип файла"

class InvalidAttachment(AppException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Некорректное вложение"

### User-Исключения

class UserInactive(UserException):
    status_code = status.HTTP_403_FORBIDDEN
    detail = "Учётная запись отключена"

class UserNotFound(UserException):
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Пользователь не найден"
    
class WrongCredentials(UserException):
    status_code = status.HTTP_403_FORBIDDEN
    detail = "Неверный логин или пароль"

class PasswordsDontMatch(UserException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Пароли не соответствуют"

class UsernameTaken(UserException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Имя пользователя занято"

class EmailTaken(UserException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Адрес электронной почты уже занят"

class OwnerViolation(UserException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Нарушение прав владельца"

class UserAlreadyBlocked(UserException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Пользователь уже заблокирован"
    
class UserIsBlocked(UserException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Вы находитесь в чёрном списке у пользователя"

class MessagePrivacyRestricted(UserException):
    status_code = status.HTTP_403_FORBIDDEN
    detail = "Пользователь ограничил круг лиц, которые могут ему писать"

class UserNotBlocked(UserException):
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Пользователь не заблокирован"

class SelfBlock(UserException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Нельзя заблокировать самого себя"

class FriendshipRequestSent(UserException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Запрос дружбы уже отправлен"

class SelfFriendshipRequest(UserException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Нельзя отправить запрос дружбы самому себе"

class InvalidFriendshipRequest(UserException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Некорректный запрос дружбы"

### Chat-Исключения

class ChatAlreadyExists(ChatException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Чат уже существует"

class ChatNotFoundError(ChatException):
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Чат не найден"

class PrivateChatError(ChatException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Операция недоступна для приватного чата"

class InvalidMemberRole(ChatException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Некорректная роль участника"

class UserAlreadyInChat(ChatException):
    status_code = status.HTTP_400_BAD_REQUEST
    detail = "Пользователь уже находится в чате"

class UserNotInChat(ChatException):
    status_code = status.HTTP_403_FORBIDDEN
    detail = "Вы не состоите в чате"
    
### Message-Исключения

class MessageNotFound(MessageException):
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Сообщение не найдено"
    
# Post-Исключения

class PostNotFound(PostException):
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Запись не найдена"
    
class CommentNotFound(PostException):
    status_code = status.HTTP_404_NOT_FOUND
    detail = "Комментарий не найден"