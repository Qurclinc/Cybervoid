import datetime as dt
from pydantic import BaseModel, ConfigDict

class Period(BaseModel):
    before: dt.datetime
    after: dt.datetime