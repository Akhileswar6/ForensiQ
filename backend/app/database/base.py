import importlib

from sqlalchemy import MetaData
from sqlalchemy.orm import DeclarativeBase

NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)


MODEL_MODULES = (
    "app.models.user",
    "app.models.case",
    "app.models.evidence",
    "app.models.event",
    "app.models.graph",
    "app.models.finding",
    "app.models.ai",
    "app.models.report",
    "app.models.audit",
)


def register_models() -> None:
    for module_name in MODEL_MODULES:
        importlib.import_module(module_name)


register_models()
