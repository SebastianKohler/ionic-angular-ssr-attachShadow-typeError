import { NgModule } from '@angular/core';
import { ServerModule } from '@angular/platform-server';

import { AppModule } from './app.module';
import { AppComponent } from './app.component';
import { IonicServerPr30967Module } from './ionic-server-pr-30967.module';

@NgModule({
  imports: [
    AppModule,
    ServerModule,
    IonicServerPr30967Module,
  ],
  bootstrap: [AppComponent],
})
export class AppServerModule {}
