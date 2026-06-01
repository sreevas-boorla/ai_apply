"""add_experience_level_to_jobs

Revision ID: 7138b022fd43
Revises: 3eebfd1b19af
Create Date: 2026-05-20 03:52:23.264896

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '7138b022fd43'
down_revision: Union[str, Sequence[str], None] = '3eebfd1b19af'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('jobs', sa.Column('experience_level', sa.String(length=50), nullable=True, server_default='Entry Level'))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('jobs', 'experience_level')

