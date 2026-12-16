import { Module } from '@nestjs/common';
import { GamesController, PlayerGamesController } from './games.controller';
import { GamesService } from './games.service';
import { GameRepository } from '@database/repositories/game.repository';

@Module({
  controllers: [GamesController, PlayerGamesController],
  providers: [GamesService, GameRepository],
  exports: [GamesService, GameRepository],
})
export class GamesModule {}
