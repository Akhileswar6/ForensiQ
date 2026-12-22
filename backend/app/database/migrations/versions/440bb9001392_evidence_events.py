from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '440bb9001392'
down_revision: Union[str, Sequence[str], None] = '85d89a1bbf05'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('evidence',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('case_id', sa.UUID(), nullable=False),
    sa.Column('original_name', sa.String(length=255), nullable=False),
    sa.Column('storage_key', sa.String(length=255), nullable=False),
    sa.Column('mime_type', sa.String(length=120), nullable=False),
    sa.Column('size_bytes', sa.BigInteger(), nullable=False),
    sa.Column('sha256', sa.String(length=64), nullable=False),
    sa.Column('status', sa.String(length=24), server_default=sa.text("'Pending'"), nullable=False),
    sa.Column('parser_version', sa.String(length=32), nullable=True),
    sa.Column('error_message', sa.Text(), nullable=True),
    sa.Column('uploaded_by', sa.UUID(), nullable=False),
    sa.Column('uploaded_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("status IN ('Pending', 'Processing', 'Completed', 'Failed')", name=op.f('ck_evidence_status_valid')),
    sa.ForeignKeyConstraint(['case_id'], ['cases.id'], name=op.f('fk_evidence_case_id_cases'), ondelete='RESTRICT'),
    sa.ForeignKeyConstraint(['uploaded_by'], ['users.id'], name=op.f('fk_evidence_uploaded_by_users')),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_evidence')),
    sa.UniqueConstraint('storage_key', name=op.f('uq_evidence_storage_key'))
    )
    op.create_index('idx_evidence_case_uploaded', 'evidence', ['case_id', 'uploaded_at'], unique=False)
    op.create_table('events',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('case_id', sa.UUID(), nullable=False),
    sa.Column('evidence_id', sa.UUID(), nullable=False),
    sa.Column('source_record_ref', sa.String(length=120), nullable=False),
    sa.Column('timestamp_utc', sa.DateTime(timezone=True), nullable=True),
    sa.Column('original_timestamp', sa.String(length=120), nullable=True),
    sa.Column('timezone_note', sa.String(length=120), nullable=True),
    sa.Column('event_type', sa.String(length=64), nullable=False),
    sa.Column('description', sa.Text(), nullable=False),
    sa.Column('raw_data', sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), 'postgresql'), nullable=False),
    sa.Column('parse_warnings', sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), 'postgresql'), server_default=sa.text("'[]'"), nullable=False),
    sa.ForeignKeyConstraint(['case_id'], ['cases.id'], name=op.f('fk_events_case_id_cases'), ondelete='RESTRICT'),
    sa.ForeignKeyConstraint(['evidence_id'], ['evidence.id'], name=op.f('fk_events_evidence_id_evidence'), ondelete='RESTRICT'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_events'))
    )
    op.create_index('idx_events_case_ts', 'events', ['case_id', 'timestamp_utc'], unique=False)
    op.create_index('idx_events_evidence', 'events', ['evidence_id'], unique=False)
    op.create_index('idx_events_raw_gin', 'events', ['raw_data'], unique=False, postgresql_using='gin')
    op.create_index('idx_events_type', 'events', ['case_id', 'event_type'], unique=False)


def downgrade() -> None:
    op.drop_index('idx_events_type', table_name='events')
    op.drop_index('idx_events_raw_gin', table_name='events', postgresql_using='gin')
    op.drop_index('idx_events_evidence', table_name='events')
    op.drop_index('idx_events_case_ts', table_name='events')
    op.drop_table('events')
    op.drop_index('idx_evidence_case_uploaded', table_name='evidence')
    op.drop_table('evidence')
